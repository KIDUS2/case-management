package com.churchdesk.service;

import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;
import com.churchdesk.dto.common.PageDto;
import com.churchdesk.enums.WorkingStatus;
import com.churchdesk.model.Church;
import com.churchdesk.model.EmployeePosting;
import com.churchdesk.model.HrLetter;
import com.churchdesk.model.Person;
import com.churchdesk.model.TransferRequest;
import com.churchdesk.repository.ChurchRepository;
import com.churchdesk.repository.EmployeePostingRepository;
import com.churchdesk.repository.PersonRepository;
import com.churchdesk.repository.TransferRequestRepository;
import com.churchdesk.util.Times;

/** Moving employees between churches: HR asks, an approver decides, and only an approval changes the person's church. */
@Service
public class TransferService {
    public static final List<String> APPROVER_CHOICES = List.of("ADMIN", "OFFICER", "SERA_ASKIYAJIE", "PAPAS");
    private static final String KEY_ROLES = "transfer.approverRoles", KEY_SELF = "transfer.selfApprove";

    public record Line(Long id, String batchId, Long personId, String personName, String employeeId, Long fromChurchId, String fromChurch,
                       Long toChurchId, String toChurch, String newPosition, LocalDate effectiveDate, String reason, String status,
                       String requestedBy, Instant requestedAt, String decidedBy, Instant decidedAt, String decisionNote,
                       String kind, String exitKind, Long replacementId, String replacementName,
                       Long letterId, String letterCode, Instant letterGivenAt) {}
    public record Rules(List<String> approverRoles, boolean selfApprove, List<String> choices, boolean canApprove) {}
    public record Create(List<Long> personIds, Long toChurchId, String newPosition, LocalDate effectiveDate, String reason, String kind, String exitKind, Long replacementId) {}
    public static final List<String> EXIT_KINDS = List.of("RESIGNED", "RETIRED", "DISMISSED", "DECEASED", "REMOVED", "OTHER");

    private final TransferRequestRepository repo;
    private final PersonRepository persons;
    private final ChurchRepository churches;
    private final EmployeePostingRepository postings;
    private final SettingService settings;
    private final AuditService audit;
    private final LetterService letters;
    private final VacancyService vacancies;

    public TransferService(TransferRequestRepository repo, PersonRepository persons, ChurchRepository churches, EmployeePostingRepository postings,
                           SettingService settings, AuditService audit, LetterService letters, VacancyService vacancies) {
        this.vacancies = vacancies; this.repo = repo; this.persons = persons; this.churches = churches; this.postings = postings; this.settings = settings; this.audit = audit; this.letters = letters;
    }

    // ---- who may approve ----
    public Set<String> approverRoles() {
        Set<String> r = Arrays.stream(settings.get(KEY_ROLES, "ADMIN").split(",")).map(String::trim).filter(APPROVER_CHOICES::contains).collect(Collectors.toCollection(LinkedHashSet::new));
        r.add("ADMIN"); // the administrator can always decide, so the system cannot lock itself
        return r;
    }
    public boolean selfApprove() { return "true".equals(settings.get(KEY_SELF, "false")); }

    private static Set<String> rolesOf(Authentication a) {
        return a.getAuthorities().stream().map(x -> x.getAuthority().replaceFirst("^ROLE_", "")).collect(Collectors.toSet());
    }
    public Rules rules(Authentication a) {
        Set<String> mine = rolesOf(a);
        return new Rules(new ArrayList<>(approverRoles()), selfApprove(), APPROVER_CHOICES, approverRoles().stream().anyMatch(mine::contains));
    }

    @Transactional
    public Rules saveRules(List<String> roles, boolean self, Authentication a) {
        List<String> clean = (roles == null ? List.<String>of() : roles).stream().filter(APPROVER_CHOICES::contains).distinct().toList();
        LinkedHashSet<String> all = new LinkedHashSet<>(clean); all.add("ADMIN");
        settings.put(KEY_ROLES, String.join(",", all));
        settings.put(KEY_SELF, String.valueOf(self));
        audit.record(a.getName(), "TRANSFER_RULES", "Setting", null, "approvers=" + String.join("+", all) + ", selfApprove=" + self);
        return rules(a);
    }

    // ---- ask ----
    @Transactional
    public String create(Create in, Authentication a) {
        if (in.personIds() == null || in.personIds().isEmpty()) throw bad("Choose at least one employee");
        List<Long> ids = in.personIds().stream().distinct().toList();
        if (ids.size() > 200) throw bad("A bulk transfer can hold up to 200 people");
        boolean exit = "EXIT".equals(in.kind());
        String reason = in.reason() == null ? "" : in.reason().trim();
        if (reason.length() < 3) throw bad("Please write the reason");
        if (reason.length() > 500) throw bad("The reason is too long (500 characters at most)");
        String batch = UUID.randomUUID().toString();
        if (exit) {
            if (in.exitKind() == null || !EXIT_KINDS.contains(in.exitKind())) throw bad("Choose why the person leaves");
            Long rid = in.replacementId();
            if (rid != null) {
                if (ids.size() != 1) throw bad("A replacement can be named only when one person leaves");
                Person rp = persons.findById(rid).orElseThrow(() -> bad("The replacement was not found"));
                if (rid.equals(ids.get(0))) throw bad("The replacement must be someone else");
                if (WorkingStatus.CHURCH_MEMBER.equals(rp.getWorkingStatus()) || WorkingStatus.LEFT.equals(rp.getWorkingStatus())) throw bad("The replacement must be a serving employee");
            }
            for (Long pid : ids) {
                Person p = persons.findById(pid).orElseThrow(() -> bad("Employee not found"));
                if (WorkingStatus.CHURCH_MEMBER.equals(p.getWorkingStatus()) || WorkingStatus.LEFT.equals(p.getWorkingStatus())) throw bad(p.getFullName() + " is not a serving employee");
                if (repo.existsByPersonIdAndStatus(pid, "PENDING")) throw bad(p.getFullName() + " already has a request waiting for a decision");
                TransferRequest t = new TransferRequest();
                t.setBatchId(batch); t.setKind("EXIT"); t.setExitKind(in.exitKind()); t.setReplacementId(rid); t.setPersonId(pid);
                t.setFromChurchId(p.getChurch().getId()); t.setEffectiveDate(in.effectiveDate()); t.setReason(reason); t.setRequestedBy(a.getName());
                repo.save(t);
            }
            audit.record(a.getName(), "EXIT_ASKED", "Transfer", batch, ids.size() + " employee(s) leaving (" + in.exitKind() + "): " + reason);
            return batch;
        }
        if ("PROMOTION".equals(in.kind())) {
            String np = in.newPosition() == null ? "" : in.newPosition().trim();
            if (np.isEmpty()) throw bad("Write the new position");
            if (np.length() > 120) throw bad("The position is too long");
            for (Long pid : ids) {
                Person p = persons.findById(pid).orElseThrow(() -> bad("Employee not found"));
                if (WorkingStatus.CHURCH_MEMBER.equals(p.getWorkingStatus()) || WorkingStatus.LEFT.equals(p.getWorkingStatus())) throw bad(p.getFullName() + " is not a serving employee");
                if (np.equalsIgnoreCase(p.getPosition() == null ? "" : p.getPosition().trim())) throw bad(p.getFullName() + " already holds the position " + np);
                if (repo.existsByPersonIdAndStatus(pid, "PENDING")) throw bad(p.getFullName() + " already has a request waiting for a decision");
                TransferRequest t = new TransferRequest();
                t.setBatchId(batch); t.setKind("PROMOTION"); t.setPersonId(pid); t.setFromChurchId(p.getChurch().getId());
                t.setNewPosition(np); t.setEffectiveDate(in.effectiveDate()); t.setReason(reason); t.setRequestedBy(a.getName());
                repo.save(t);
            }
            audit.record(a.getName(), "PROMOTION_ASKED", "Transfer", batch, ids.size() + " employee(s) to " + np + ": " + reason);
            return batch;
        }
        // the employee may only ask to move; with no church given, the office finds a place later (matching open places)
        Church to = in.toChurchId() == null ? null : churches.findById(in.toChurchId()).orElseThrow(() -> bad("Church not found"));
        String position = in.newPosition() == null || in.newPosition().isBlank() ? null : in.newPosition().trim();
        if (position != null && position.length() > 120) throw bad("The position is too long");
        for (Long pid : ids) {
            Person p = persons.findById(pid).orElseThrow(() -> bad("Employee not found"));
            if (WorkingStatus.CHURCH_MEMBER.equals(p.getWorkingStatus()) || WorkingStatus.LEFT.equals(p.getWorkingStatus())) throw bad(p.getFullName() + " is not a serving employee");
            if (to != null && p.getChurch().getId().equals(to.getId())) throw bad(p.getFullName() + " already serves at " + to.getName());
            if (to != null) assertSalaryHolds(p, to, position);
            if (repo.existsByPersonIdAndStatus(pid, "PENDING")) throw bad(p.getFullName() + " already has a transfer waiting for a decision");
            TransferRequest t = new TransferRequest();
            t.setBatchId(batch); t.setPersonId(pid); t.setFromChurchId(p.getChurch().getId()); t.setToChurchId(to == null ? null : to.getId());
            t.setNewPosition(position); t.setEffectiveDate(in.effectiveDate()); t.setReason(reason); t.setRequestedBy(a.getName());
            repo.save(t);
        }
        audit.record(a.getName(), "TRANSFER_ASKED", "Transfer", batch, ids.size() + " employee(s) to " + (to == null ? "a place to be found" : to.getName()) + ": " + reason);
        return batch;
    }

    /** The new place must pay at least as much as the person earns now. When the salary of either is not on record, nothing is refused. */
    private void assertSalaryHolds(Person p, Church to, String newPosition) {
        String pos = newPosition != null ? newPosition : p.getPosition();
        if ("LOWER".equals(vacancies.salaryVerdict(p.getSalary(), to.getId(), pos)))
            throw bad(p.getFullName() + ": the salary of " + (pos == null ? "this position" : pos) + " at " + to.getName() + " is lower than the salary now. A transfer must pay at least the same.");
    }

    /** Open places for the position of the person in this request, with the salary check. */
    @Transactional(readOnly = true)
    public List<VacancyService.Match> matches(Long requestId) {
        TransferRequest t = repo.findById(requestId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Request not found"));
        Person p = persons.findById(t.getPersonId()).orElseThrow(() -> bad("Employee not found"));
        return vacancies.matches(t.getNewPosition() != null ? t.getNewPosition() : p.getPosition(), t.getFromChurchId(), p.getSalary());
    }

    /** The office chooses the place for a request that has none yet. */
    @Transactional
    public void place(Long requestId, Long churchId, Authentication a) {
        TransferRequest t = repo.findById(requestId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Request not found"));
        if (!"PENDING".equals(t.getStatus())) throw bad("This request was already decided");
        if ("EXIT".equals(t.getKind()) || "PROMOTION".equals(t.getKind())) throw bad("This request has no place to choose");
        Church to = churches.findById(churchId).orElseThrow(() -> bad("Church not found"));
        Person p = persons.findById(t.getPersonId()).orElseThrow(() -> bad("Employee not found"));
        if (p.getChurch().getId().equals(to.getId())) throw bad(p.getFullName() + " already serves at " + to.getName());
        assertSalaryHolds(p, to, t.getNewPosition());
        t.setToChurchId(to.getId());
        audit.record(a.getName(), "TRANSFER_PLACE", "Transfer", String.valueOf(requestId), p.getFullName() + " -> " + to.getName());
    }

    @Transactional
    public void cancel(Long id, Authentication a) {
        TransferRequest t = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Request not found"));
        if (!"PENDING".equals(t.getStatus())) throw bad("This request was already decided");
        if (!t.getRequestedBy().equals(a.getName()) && !rolesOf(a).contains("ADMIN")) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the person who asked, or the administrator, can withdraw it");
        t.setStatus("CANCELLED"); t.setDecidedBy(a.getName()); t.setDecidedAt(Instant.now());
        audit.record(a.getName(), "TRANSFER_CANCELLED", "Transfer", String.valueOf(id), null);
    }

    // ---- decide ----
    @Transactional
    public int decide(Long id, String batchId, boolean approve, String note, Authentication a) {
        if (approverRoles().stream().noneMatch(rolesOf(a)::contains))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not allowed to decide transfers");
        String why = note == null ? "" : note.trim();
        if (!approve && why.length() < 3) throw bad("Please write why the transfer is refused");
        List<TransferRequest> rows = batchId != null ? repo.findByBatchId(batchId) : repo.findById(id).map(List::of).orElse(List.of());
        rows = rows.stream().filter(t -> "PENDING".equals(t.getStatus())).toList();
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Nothing waiting for a decision here");
        if (!selfApprove() && rows.stream().anyMatch(t -> t.getRequestedBy().equals(a.getName())))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You asked for this transfer yourself, so someone else has to decide it");
        int moved = 0;
        for (TransferRequest t : rows) {
            t.setDecidedBy(a.getName()); t.setDecidedAt(Instant.now());
            if (!approve) { t.setStatus("REJECTED"); t.setDecisionNote(why); continue; }
            Person p = persons.findById(t.getPersonId()).orElse(null);
            if (p == null || !p.getChurch().getId().equals(t.getFromChurchId())) {
                t.setStatus("REJECTED"); t.setDecisionNote("The person's church changed after this request, so it was not applied"); continue;
            }
            if ("EXIT".equals(t.getKind())) { moved += applyExit(t, p, a); continue; }
            if ("PROMOTION".equals(t.getKind())) { moved += applyPromotion(t, p, why, a); continue; }
            if (t.getToChurchId() == null) throw bad(p.getFullName() + " has no place yet. Press “Find places” on the request and choose one first.");
            Church to = churches.findById(t.getToChurchId()).orElseThrow();
            assertSalaryHolds(p, to, t.getNewPosition());
            String oldPos = p.getPosition();
            p.setChurch(to);
            if (t.getNewPosition() != null) p.setPosition(t.getNewPosition());
            persons.save(p);
            var open = postings.findFirstByPersonIdAndEndDateIsNullOrderByStartDateDescIdDesc(p.getId());
            LocalDate start = t.getEffectiveDate() != null ? t.getEffectiveDate() : Times.today();
            open.ifPresent(o -> { o.setEndDate(start); postings.save(o); });
            EmployeePosting n = new EmployeePosting();
            n.setPersonId(p.getId()); n.setPlace(to.getName()); n.setPosition(p.getPosition()); n.setStartDate(start);
            n.setNotes("Transfer: " + t.getReason());
            postings.save(n);
            t.setStatus("APPROVED"); t.setDecisionNote(why.isEmpty() ? null : why);
            moved++;
            String fromName = churches.findById(t.getFromChurchId()).map(Church::getName).orElse("?");
            letters.issueForRequest(p, "TRANSFER", "ይህ ደብዳቤ " + p.getFullName() + " ከ" + fromName + " ወደ " + to.getName() + " መዛወራቸውን ያረጋግጣል።"
                    + (!Objects.equals(oldPos, p.getPosition()) && p.getPosition() != null ? "\nአዲሱ ኃላፊነት፦ " + p.getPosition() + "።" : "")
                    + "\nየሚጀምርበት ቀን፦ " + start + "።\n\nምክንያት፦ " + t.getReason(), to.getName(), p.getPosition(), t.getId(), a.getName());
            audit.record(a.getName(), "TRANSFER_DONE", "Person", String.valueOf(p.getId()),
                    p.getFullName() + ": " + t.getFromChurchId() + " -> " + to.getName() + (oldPos != null && !Objects.equals(oldPos, p.getPosition()) ? ", position " + oldPos + " -> " + p.getPosition() : ""));
        }
        audit.record(a.getName(), approve ? "TRANSFER_APPROVED" : "TRANSFER_REFUSED", "Transfer", batchId != null ? batchId : String.valueOf(id), rows.size() + " request(s)" + (why.isEmpty() ? "" : ": " + why));
        return moved;
    }

    private void closeAndOpen(Person p, String place, String position, LocalDate start, String note) {
        postings.findFirstByPersonIdAndEndDateIsNullOrderByStartDateDescIdDesc(p.getId()).ifPresent(o -> { o.setEndDate(start); postings.save(o); });
        EmployeePosting n = new EmployeePosting();
        n.setPersonId(p.getId()); n.setPlace(place); n.setPosition(position); n.setStartDate(start); n.setNotes(note);
        postings.save(n);
    }

    private int applyPromotion(TransferRequest t, Person p, String why, Authentication a) {
        LocalDate start = t.getEffectiveDate() != null ? t.getEffectiveDate() : Times.today();
        String oldPos = p.getPosition(), place = p.getChurch().getName();
        p.setPosition(t.getNewPosition());
        persons.save(p);
        closeAndOpen(p, place, t.getNewPosition(), start, "Promotion: " + t.getReason());
        t.setStatus("APPROVED"); t.setDecisionNote(why.isEmpty() ? null : why);
        letters.issueForRequest(p, "PROMOTION", "ይህ ደብዳቤ " + p.getFullName() + " በ" + place + " "
                + (oldPos == null || oldPos.isBlank() ? "" : "ከ" + oldPos + " ") + "ወደ " + t.getNewPosition() + " የሥራ ዕድገት ማግኘታቸውን ያረጋግጣል።\nየሚጀምርበት ቀን፦ " + start + "።\n\nምክንያት፦ " + t.getReason(),
                place, t.getNewPosition(), t.getId(), a.getName());
        audit.record(a.getName(), "PROMOTION_DONE", "Person", String.valueOf(p.getId()), p.getFullName() + ": " + oldPos + " -> " + t.getNewPosition());
        return 1;
    }

    private static String exitWord(String k) {
        return switch (k == null ? "" : k) { case "RESIGNED" -> "በመልቀቂያ"; case "RETIRED" -> "በጡረታ"; case "DISMISSED" -> "ከሥራ በመሰናበት"; case "DECEASED" -> "በሕልፈት"; case "REMOVED" -> "በመነሳት"; default -> "በሌላ ምክንያት"; };
    }

    /** The person leaves the service; if a replacement was named, that person takes over the same place and position. */
    private int applyExit(TransferRequest t, Person p, Authentication a) {
        LocalDate day = t.getEffectiveDate() != null ? t.getEffectiveDate() : Times.today();
        String place = p.getChurch().getName(), pos = p.getPosition();
        postings.findFirstByPersonIdAndEndDateIsNullOrderByStartDateDescIdDesc(p.getId()).ifPresent(o -> {
            o.setEndDate(day); o.setNotes("Left the service (" + t.getExitKind() + "): " + t.getReason()); postings.save(o);
        });
        p.setWorkingStatus(WorkingStatus.LEFT);
        persons.save(p);
        String extra = "";
        if (t.getReplacementId() != null) {
            Person r = persons.findById(t.getReplacementId()).orElse(null);
            if (r != null && !WorkingStatus.LEFT.equals(r.getWorkingStatus())) {
                r.setChurch(p.getChurch()); r.setPosition(pos);
                persons.save(r);
                closeAndOpen(r, place, pos, day, "Took over from " + p.getFullName());
                extra = ", replaced by " + r.getFullName();
            }
        }
        t.setStatus("APPROVED");
        letters.issueForRequest(p, "EXIT", "ይህ ደብዳቤ " + p.getFullName() + " በ" + place + (pos == null || pos.isBlank() ? "" : " በ" + pos + " ኃላፊነት") + " ያገለግሉ የነበረውን አገልግሎት " + exitWord(t.getExitKind())
                + " በ" + day + " ማብቃቱን ያረጋግጣል።" + (extra.isEmpty() ? "" : "\n\nቦታውን የተረከቡት፦ " + extra.replace(", replaced by ", "") + "።") + "\n\nምክንያት፦ " + t.getReason(), place, pos, t.getId(), a.getName());
        audit.record(a.getName(), "EXIT_DONE", "Person", String.valueOf(p.getId()), p.getFullName() + " left " + place + " (" + t.getExitKind() + ")" + extra);
        return 1;
    }

    // ---- read ----
    @Transactional(readOnly = true)
    public PageDto<Line> list(String status, int page, int size) {
        String s = status == null ? "" : status.trim().toUpperCase(Locale.ROOT);
        var r = repo.list(s, PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 100)));
        Map<Long, Church> cache = new HashMap<>();
        var lt = letters.byRequest(r.getContent().stream().map(TransferRequest::getId).toList());
        var lines = r.getContent().stream().map(t -> {
            HrLetter lx = lt.get(t.getId());
            Person p = persons.findById(t.getPersonId()).orElse(null);
            Church f = cache.computeIfAbsent(t.getFromChurchId(), k -> churches.findById(k).orElse(null));
            Person rp = t.getReplacementId() == null ? null : persons.findById(t.getReplacementId()).orElse(null);
            Church to = t.getToChurchId() == null ? null : cache.computeIfAbsent(t.getToChurchId(), k -> churches.findById(k).orElse(null));
            return new Line(t.getId(), t.getBatchId(), t.getPersonId(), p == null ? "?" : p.getFullName(), p == null ? null : p.getEmployeeId(),
                    t.getFromChurchId(), f == null ? "?" : f.getName(), t.getToChurchId(), to == null ? null : to.getName(), t.getNewPosition(),
                    t.getEffectiveDate(), t.getReason(), t.getStatus(), t.getRequestedBy(), t.getRequestedAt(), t.getDecidedBy(), t.getDecidedAt(), t.getDecisionNote(),
                    t.getKind(), t.getExitKind(), t.getReplacementId(), rp == null ? null : rp.getFullName(),
                    lx == null ? null : lx.getId(), lx == null ? null : lx.getCode(), lx == null ? null : lx.getHandedOverAt());
        }).toList();
        return new PageDto<>(lines, r.getTotalElements(), r.getNumber(), r.getSize());
    }

    @Transactional(readOnly = true)
    public long pending() { return repo.countByStatus("PENDING"); }

    @Transactional(readOnly = true)
    public long lettersWaiting() { return letters.waitingCount(); }

    private static ResponseStatusException bad(String m) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, m); }
}
