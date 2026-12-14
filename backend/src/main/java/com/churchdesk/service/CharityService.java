package com.churchdesk.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import com.churchdesk.dto.common.Download;
import com.churchdesk.dto.response.CharityFileDto;
import com.churchdesk.model.CharityFile;
import com.churchdesk.repository.CharityFileRepository;
import org.springframework.core.io.FileSystemResource;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import com.churchdesk.dto.request.CharityDecisionIn;
import com.churchdesk.dto.request.CharityRequestIn;
import com.churchdesk.dto.response.CharityDto;
import com.churchdesk.enums.Role;
import com.churchdesk.model.AppUser;
import com.churchdesk.model.CharityRequest;
import com.churchdesk.model.Church;
import com.churchdesk.repository.CharityRequestRepository;
import com.churchdesk.repository.ChurchRepository;

/** Churches ask the diocese for help (charity). Staff record the request, the leadership approves or declines it, the office marks it given. */
@Service
public class CharityService {

    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private final CharityRequestRepository requests;
    private final ChurchRepository churches;
    private final OptionService options;
    private final AuditService audit;
    private final EmailSender email;
    private final SettingService settings;
    private final CharityFileRepository files;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;
    private final Path root;
    private final SecureRandom random = new SecureRandom();
    private static final Set<String> ALLOWED = Set.of("pdf", "jpg", "jpeg", "png", "doc", "docx", "xls", "xlsx", "txt");
    private static final Set<String> TYPES = Set.of("CHURCH", "DIOCESE", "ORGANISATION", "PERSON");
    private static final Set<String> FORMS = Set.of("MONEY", "IN_KIND", "BOTH");

    public CharityService(CharityRequestRepository requests, ChurchRepository churches, OptionService options, AuditService audit,
                          EmailSender email, SettingService settings, CharityFileRepository files, org.springframework.jdbc.core.JdbcTemplate jdbc,
                          @Value("${app.storage.dir:./uploads}") String dir) throws IOException {
        this.requests = requests; this.churches = churches; this.options = options; this.audit = audit; this.email = email; this.settings = settings;
        this.files = files; this.jdbc = jdbc; this.root = Path.of(dir).toAbsolutePath().normalize(); Files.createDirectories(root);
    }

    /** Newest first. A sub-city office sees only the churches of its own sub-city. */
    @Transactional(readOnly = true)
    public List<CharityDto> list(AppUser me) {
        Map<Long, Church> byId = churches.findAll().stream().collect(Collectors.toMap(Church::getId, Function.identity()));
        return requests.findAll().stream()
                .sorted((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()))
                .filter(r -> canSee(me, r.getChurchId() == null ? null : byId.get(r.getChurchId())))
                .map(r -> dto(r, r.getChurchId() == null ? null : byId.get(r.getChurchId()))).toList();
    }

    @Transactional
    public CharityDto create(CharityRequestIn in, AppUser me) {
        String type = in.requesterType().trim().toUpperCase(Locale.ROOT);
        if (!TYPES.contains(type)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please choose who is asking.");
        String form = in.helpForm().trim().toUpperCase(Locale.ROOT);
        if (!FORMS.contains(form)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please choose the form of help.");
        CharityRequest r = new CharityRequest();
        Church church = null;
        if ("CHURCH".equals(type)) {
            if (in.churchId() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please choose the church.");
            church = churches.findById(in.churchId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please choose the church."));
            if (!canSee(me, church)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only record requests for churches of your own sub-city.");
            r.setChurchId(church.getId());
            r.setRequesterName(church.getName());
        } else {
            if (me.getRole() == Role.SUBCITY) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "A sub-city office records requests of its own churches only.");
            if (in.requesterName() == null || in.requesterName().isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please write the name of who is asking.");
            r.setRequesterName(in.requesterName().trim());
        }
        boolean money = !"IN_KIND".equals(form), goods = !"MONEY".equals(form);
        String items = in.items() == null ? "" : in.items().trim();
        if (goods && items.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please list the goods that are needed and how many.");
        r.setRequesterType(type);
        r.setRequesterPhone(blankToNull(in.requesterPhone()));
        r.setRequesterEmail(blankToNull(in.requesterEmail()));
        r.setHelpForm(form);
        r.setItems(goods ? items : null);
        r.setAmount(money ? in.amount() : null);
        r.setRequestType(options.requireRequestType(in.requestType()));
        r.setDetails(in.details().trim());
        r.setRequestedBy(me.getUsername());
        r.setCode(newCode());
        r = requests.save(r);
        audit.record(me.getUsername(), "CHARITY_REQUESTED", "CHARITY", r.getCode(), r.getRequesterName() + " · " + r.getRequestType() + " · " + form);
        return dto(r, church);
    }

    private static String blankToNull(String v) { return v == null || v.isBlank() ? null : v.trim(); }

    @Transactional
    public CharityFileDto addFile(Long id, MultipartFile file, AppUser me) throws IOException {
        CharityRequest r = find(id);
        Church c = r.getChurchId() == null ? null : churches.findById(r.getChurchId()).orElse(null);
        if (!canSee(me, c)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot add files to this request.");
        if (file == null || file.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please choose a file");
        String original = cleanName(file.getOriginalFilename());
        String ext = original.contains(".") ? original.substring(original.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT) : "";
        if (!ALLOWED.contains(ext)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That file type is not allowed. Use PDF, image, Word, Excel or text files.");
        String stored = UUID.randomUUID() + "." + ext;
        Files.copy(file.getInputStream(), root.resolve(stored), StandardCopyOption.REPLACE_EXISTING);
        CharityFile f = new CharityFile();
        f.setRequestId(id); f.setOriginalName(original); f.setStoredName(stored); f.setContentType(file.getContentType()); f.setSizeBytes(file.getSize()); f.setUploadedBy(me.getUsername());
        f = files.save(f);
        audit.record(me.getUsername(), "CHARITY_FILE_ADDED", "CHARITY", r.getCode(), original);
        return fileDto(f);
    }

    @Transactional
    public Download loadFile(Long fileId, AppUser me) {
        CharityFile f = files.findById(fileId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "File not found"));
        CharityRequest r = find(f.getRequestId());
        Church c = r.getChurchId() == null ? null : churches.findById(r.getChurchId()).orElse(null);
        if (!canSee(me, c)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot open this file.");
        Path p = root.resolve(f.getStoredName()).normalize();
        if (!p.startsWith(root) || !Files.exists(p)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "The file is missing from storage");
        jdbc.update("insert into charity_file_view (file_id, username) values (?, ?) on conflict do nothing", fileId, me.getUsername());
        return new Download(new FileSystemResource(p), f.getOriginalName(), f.getContentType());
    }

    @Transactional
    public void deleteFile(Long fileId, AppUser me) throws IOException {
        CharityFile f = files.findById(fileId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "File not found"));
        CharityRequest r = find(f.getRequestId());
        if (!CharityRequest.NEW.equals(r.getStatus())) throw new ResponseStatusException(HttpStatus.CONFLICT, "Files can only be removed before the decision.");
        Files.deleteIfExists(root.resolve(f.getStoredName()).normalize());
        files.delete(f);
        audit.record(me.getUsername(), "CHARITY_FILE_REMOVED", "CHARITY", r.getCode(), f.getOriginalName());
    }

    private CharityFileDto fileDto(CharityFile f) { return new CharityFileDto(f.getId(), f.getOriginalName(), f.getContentType(), f.getSizeBytes(), f.getUploadedBy(), f.getUploadedAt()); }

    private static String cleanName(String n) {
        if (n == null || n.isBlank()) return "file";
        String base = n.replace('\\', '/');
        base = base.substring(base.lastIndexOf('/') + 1).replaceAll("[\\r\\n\"]", "_");
        return base.length() > 200 ? base.substring(base.length() - 200) : base;
    }

    /** The leader confirms they read the request and opened every attached document. Approving needs this first. */
    @Transactional
    public CharityDto markReviewed(Long id, AppUser me) {
        CharityRequest r = find(id);
        if (!CharityRequest.NEW.equals(r.getStatus())) throw new ResponseStatusException(HttpStatus.CONFLICT, "This request was already decided.");
        List<CharityFile> fl = files.findByRequestIdOrderByUploadedAtAsc(r.getId());
        int missing = 0;
        for (CharityFile f : fl) {
            Integer seen = jdbc.queryForObject("select count(*) from charity_file_view where file_id = ? and username = ?", Integer.class, f.getId(), me.getUsername());
            if (seen == null || seen == 0) missing++;
        }
        if (missing > 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please open every attached document first (" + missing + " not opened yet).");
        r.setReviewedBy(me.getUsername()); r.setReviewedAt(Instant.now());
        audit.record(me.getUsername(), "CHARITY_REVIEWED", "CHARITY", r.getCode(), fl.size() + " document(s) opened");
        Church church = (r.getChurchId() == null ? java.util.Optional.<Church>empty() : churches.findById(r.getChurchId())).orElse(null);
        return dto(r, church);
    }

    @Transactional
    public CharityDto decide(Long id, CharityDecisionIn in, AppUser me) {
        CharityRequest r = find(id);
        if (!CharityRequest.NEW.equals(r.getStatus())) throw new ResponseStatusException(HttpStatus.CONFLICT, "This request was already decided.");
        boolean approve = Boolean.TRUE.equals(in.approve());
        String note = in.note() == null || in.note().isBlank() ? null : in.note().trim();
        if (!approve && note == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please write the reason for declining.");
        if (approve && !me.getUsername().equals(r.getReviewedBy()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please read the request details and open every attached document before approving.");
        r.setStatus(approve ? CharityRequest.APPROVED : CharityRequest.DECLINED);
        r.setDecisionNote(note);
        r.setDecidedBy(me.getUsername());
        r.setDecidedAt(Instant.now());
        audit.record(me.getUsername(), approve ? "CHARITY_APPROVED" : "CHARITY_DECLINED", "CHARITY", r.getCode(), note);
        Church church = churches.findById(r.getChurchId()).orElse(null);
        return dto(r, church, tell(church, r, approve ? "APPROVED" : "DECLINED", me));
    }

    /** The help was given. */
    @Transactional
    public CharityDto done(Long id, AppUser me) {
        CharityRequest r = find(id);
        if (!CharityRequest.APPROVED.equals(r.getStatus())) throw new ResponseStatusException(HttpStatus.CONFLICT, "Only an approved request can be marked as given.");
        r.setStatus(CharityRequest.DONE);
        r.setDoneBy(me.getUsername());
        r.setDoneAt(Instant.now());
        audit.record(me.getUsername(), "CHARITY_GIVEN", "CHARITY", r.getCode(), null);
        Church church = churches.findById(r.getChurchId()).orElse(null);
        return dto(r, church, tell(church, r, "GIVEN", me));
    }

    /** Tells the church by email (in the administrator's default language) that its request was approved, declined or given. Never blocks the decision. */
    private String tell(Church church, CharityRequest r, String what, AppUser me) {
        String to = r.getRequesterEmail() != null ? r.getRequesterEmail().trim() : church == null || church.getEmail() == null ? "" : church.getEmail().trim();
        String who = r.getRequesterName() == null ? (church == null ? "" : church.getName()) : r.getRequesterName();
        if (!to.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")) {
            audit.record(me.getUsername(), "CHARITY_NOT_NOTIFIED", "CHARITY", r.getCode(), "no email address for the requester");
            return "NO_EMAIL";
        }
        boolean en = "EN".equals(MessageLanguage.defaultOf(settings));
        String note = r.getDecisionNote() == null ? "" : r.getDecisionNote();
        String subject, body;
        switch (what) {
            case "APPROVED" -> {
                subject = en ? "Your charity request was approved" : "የበጎ አድራጎት ጥያቄዎ ተፈቅዷል";
                body = en ? "The diocese approved your charity request " + r.getCode() + "." + (note.isEmpty() ? "" : "\n\n" + note) + "\n\nThe office will contact you about the help."
                          : "ሀገረ ስብከቱ የበጎ አድራጎት ጥያቄዎን (" + r.getCode() + ") ፈቅዷል።" + (note.isEmpty() ? "" : "\n\n" + note) + "\n\nስለ እርዳታው ቢሮው ያነጋግርዎታል።";
            }
            case "DECLINED" -> {
                subject = en ? "About your charity request" : "ስለ በጎ አድራጎት ጥያቄዎ";
                body = en ? "The diocese could not approve your charity request " + r.getCode() + ".\n\nReason: " + note
                          : "ሀገረ ስብከቱ የበጎ አድራጎት ጥያቄዎን (" + r.getCode() + ") መፍቀድ አልቻለም።\n\nምክንያት፦ " + note;
            }
            default -> {
                subject = en ? "Your charity help has been given" : "የበጎ አድራጎት እርዳታዎ ተሰጥቷል";
                body = en ? "The help for your charity request " + r.getCode() + " has been given." : "ለበጎ አድራጎት ጥያቄዎ (" + r.getCode() + ") የተፈቀደው እርዳታ ተሰጥቷል።";
            }
        }
        String base = settings.get(AppointmentService.PUBLIC_URL, "").trim();
        base = base.isEmpty() ? null : base.replaceAll("/+$", "");
        try {
            email.send(to, subject, (en ? "Dear " : "ውድ ") + who + (en ? ",\n\n" : "፣\n\n") + body,
                    EmailTemplates.notice(en ? "EN" : "AM", who, subject, body, null, base),
                    en ? "Church Case Desk · Addis Ababa Diocese" : "የጉዳይ መከታተያ ዴስክ · የአዲስ አበባ ሀገረ ስብከት");
            audit.record(me.getUsername(), "CHARITY_NOTIFIED", "CHARITY", r.getCode(), what + " → " + to);
            return "EMAIL_SENT";
        } catch (Exception e) {
            audit.record(me.getUsername(), "CHARITY_NOT_NOTIFIED", "CHARITY", r.getCode(), "email failed: " + e.getMessage());
            return "FAILED";
        }
    }

    private CharityRequest find(Long id) { return requests.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Request not found")); }

    private static boolean canSee(AppUser me, Church c) {
        if (me.getRole() != Role.SUBCITY) return true;
        return c != null && me.getSubCity() != null && me.getSubCity().equals(c.getSubCity());
    }

    private CharityDto dto(CharityRequest r, Church c) { return dto(r, c, null); }

    private CharityDto dto(CharityRequest r, Church c, String notice) {
        String name = r.getRequesterName() != null ? r.getRequesterName() : c == null ? "?" : c.getName();
        List<CharityFileDto> fl = files.findByRequestIdOrderByUploadedAtAsc(r.getId()).stream().map(this::fileDto).toList();
        return new CharityDto(r.getId(), r.getCode(), r.getChurchId(), name, c == null ? null : c.getSubCity(), r.getRequestType(), r.getDetails(),
                r.getAmount(), r.getStatus(), r.getDecisionNote(), r.getRequestedBy(), r.getCreatedAt(), r.getDecidedBy(), r.getDecidedAt(), r.getDoneAt(), notice,
                r.getRequesterType(), name, r.getRequesterPhone(), r.getRequesterEmail(), r.getHelpForm(), r.getItems(), fl, r.getReviewedBy());
    }

    private String newCode() {
        for (int n = 0; n < 20; n++) {
            StringBuilder sb = new StringBuilder("CR");
            for (int i = 0; i < 6; i++) sb.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
            if (!requests.existsByCode(sb.toString())) return sb.toString();
        }
        throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not make a request number. Please try again.");
    }
}
