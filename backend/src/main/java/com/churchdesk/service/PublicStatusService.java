package com.churchdesk.service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import com.churchdesk.dto.response.PublicCaseStatus;
import com.churchdesk.enums.AppointmentStatus;
import com.churchdesk.enums.EventType;
import com.churchdesk.enums.PartyRole;
import com.churchdesk.enums.ReviewStatus;
import com.churchdesk.model.Appointment;
import com.churchdesk.model.CaseEvent;
import com.churchdesk.model.CaseParty;
import com.churchdesk.model.ChurchCase;
import com.churchdesk.model.Person;
import com.churchdesk.model.SmsMessage;
import com.churchdesk.repository.AppointmentRepository;
import com.churchdesk.repository.CaseEventRepository;
import com.churchdesk.repository.ChurchCaseRepository;
import com.churchdesk.repository.SmsMessageRepository;
import com.churchdesk.security.JwtService;
import com.churchdesk.util.Phones;

/**
 * Lets the person who brought a case check how it is going, without signing in. They give the case number and the email
 * or phone number registered on the case; a one-time code is sent to that contact (and only to it); with the right code
 * they can see the progress for a limited time. Only progress is shown, never names or notes. Both times are settings.
 */
@Service
public class PublicStatusService {
    private static final int MAX_TRIES = 15;           // requests per address in the window
    private static final long WINDOW_MS = 15 * 60_000L;
    private static final int MAX_CODES_PER_HOUR = 3;   // codes sent for one case
    private static final String TG_KEY = "telegram";
    private static final int MAX_WRONG = 5;            // wrong tries on one code
    private static final String BAD_CODE = "The code is not correct or has expired. Please ask for a new code.";

    private final ChurchCaseRepository cases;
    private final AppointmentRepository appointments;
    private final AuditService audit;
    private final JdbcTemplate jdbc;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final SettingService settings;
    private final SmsGateway gateway;
    private final EmailSender email;
    private final SmsMessageRepository messages;
    private final CaseEventRepository events;
    private final TelegramService telegram;
    private final SecureRandom random = new SecureRandom();
    private final Map<String, Deque<Long>> tries = new ConcurrentHashMap<>();

    public PublicStatusService(ChurchCaseRepository cases, AppointmentRepository appointments, AuditService audit, JdbcTemplate jdbc,
                               PasswordEncoder encoder, JwtService jwt, SettingService settings, SmsGateway gateway, EmailSender email,
                               SmsMessageRepository messages, CaseEventRepository events, TelegramService telegram) {
        this.cases = cases; this.appointments = appointments; this.audit = audit; this.jdbc = jdbc; this.encoder = encoder; this.jwt = jwt;
        this.settings = settings; this.gateway = gateway; this.email = email; this.messages = messages; this.events = events; this.telegram = telegram;
    }

    private int otpMinutes() { return Math.max(1, Math.min(60, settings.getInt(AppointmentService.OTP_MINUTES, 10))); }
    private int viewMinutes() { return Math.max(1, Math.min(240, settings.getInt(AppointmentService.VIEW_MINUTES, 15))); }

    // ---- step 1: ask for a code ----

    /** Always answers the same way, so nobody can find out which cases or contacts exist. */
    @Transactional(noRollbackFor = ResponseStatusException.class)
    public PublicCaseStatus.CodeSent askCode(String rawCode, String rawContact, String who) {
        throttle(who);
        int valid = otpMinutes();
        PublicCaseStatus.CodeSent same = new PublicCaseStatus.CodeSent("If these details match a case, we have sent a code.", valid);
        Contact ct = Contact.parse(rawContact);
        Target t = find(rawCode, ct);
        if (t == null) { audit.record("public", "STATUS_CODE_MISS", "CASE", clean(rawCode), null); return same; }

        Integer recent = jdbc.queryForObject("select count(*) from status_otp where case_id = ? and created_at > now() - interval '1 hour'", Integer.class, t.c.getId());
        if (recent != null && recent >= MAX_CODES_PER_HOUR)
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many codes were asked for this case. Please try again in an hour.");

        String otp = String.format("%06d", random.nextInt(1_000_000));
        jdbc.update("insert into status_otp (case_id, contact, code_hash, expires_at) values (?, ?, ?, ?)",
                t.c.getId(), ct.key, encoder.encode(otp), Timestamp.from(Instant.now().plus(valid, ChronoUnit.MINUTES)));
        String lang = MessageLanguage.of(t.person, settings);
        String name = t.person.getFullName();
        String text = codeText(lang, name, otp, valid);
        try {
            if (t.email) {
                email.send(t.to, codeSubject(lang), text, EmailTemplates.otp(lang, name, otp, valid, publicBase()),
                        "EN".equals(lang) ? "Church Case Desk · Addis Ababa Diocese" : "የጉዳይ መከታተያ ዴስክ · የአዲስ አበባ ሀገረ ስብከት");
                messages.save(new SmsMessage(t.c.getId(), "EMAIL", t.to, "Verification code (hidden)", "log".equals(email.mode()) ? "LOGGED" : "SENT", null));
            } else {
                gateway.send(t.to, text);
                messages.save(new SmsMessage(t.c.getId(), "SMS", t.to, "Verification code (hidden)", "log".equals(gateway.mode()) ? "LOGGED" : "SENT", null));
            }
        } catch (Exception e) {
            messages.save(new SmsMessage(t.c.getId(), t.email ? "EMAIL" : "SMS", t.to, "Verification code (hidden)", "FAILED", String.valueOf(e.getMessage())));
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "We could not send the code right now. Please try again later, or visit the diocese office.");
        }
        audit.record("public", "STATUS_CODE_SENT", "CASE", t.c.getCode(), t.email ? "email" : "phone");
        return same;
    }

    /** The person has the case code but got no text or email: send the code to the Telegram they linked at the office. Same answer whatever happens. */
    @Transactional(noRollbackFor = ResponseStatusException.class)
    public PublicCaseStatus.CodeSent askTelegramCode(String rawCode, String who) {
        throttle(who);
        int valid = otpMinutes();
        PublicCaseStatus.CodeSent same = new PublicCaseStatus.CodeSent("If this case follows Telegram, we have sent a code there.", valid);
        String code = clean(rawCode);
        ChurchCase c = code.isEmpty() ? null : cases.findByCode(code).orElse(null);
        if (c == null || !telegram.follows(c.getId())) { audit.record("public", "STATUS_CODE_MISS", "CASE", code, "telegram"); return same; }
        Integer recent = jdbc.queryForObject("select count(*) from status_otp where case_id = ? and created_at > now() - interval '1 hour'", Integer.class, c.getId());
        if (recent != null && recent >= MAX_CODES_PER_HOUR)
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many codes were asked for this case. Please try again in an hour.");
        String otp = String.format("%06d", random.nextInt(1_000_000));
        jdbc.update("insert into status_otp (case_id, contact, code_hash, expires_at) values (?, ?, ?, ?)",
                c.getId(), TG_KEY, encoder.encode(otp), Timestamp.from(Instant.now().plus(valid, ChronoUnit.MINUTES)));
        telegram.sendToCase(c.getId(), "Your verification code is " + otp + ". It is valid for " + valid + " minutes. Do not share it with anyone.\n"
                + "የማረጋገጫ ኮድዎ " + otp + " ነው። ለ" + valid + " ደቂቃ ብቻ ያገለግላል። ለማንም አይስጡ።");
        audit.record("public", "STATUS_CODE_SENT", "CASE", c.getCode(), "telegram");
        return same;
    }

    // ---- step 2: check the code ----

    @Transactional(noRollbackFor = ResponseStatusException.class)
    public PublicCaseStatus.Verified verify(String rawCode, String rawContact, String otp, String who) {
        throttle(who);
        boolean tg = rawContact != null && rawContact.trim().equalsIgnoreCase(TG_KEY);
        Contact ct = tg ? new Contact(false, TG_KEY) : Contact.parse(rawContact);
        Target t;
        if (tg) { ChurchCase tc = cases.findByCode(clean(rawCode)).orElse(null); t = tc == null ? null : new Target(tc, null, null, false); }
        else t = find(rawCode, ct);
        if (t == null) { audit.record("public", "STATUS_CODE_WRONG", "CASE", clean(rawCode), null); throw bad(BAD_CODE); }
        List<Map<String, Object>> rows = jdbc.queryForList(
                "select id, code_hash, attempts from status_otp where case_id = ? and contact = ? and not used and expires_at > now() order by id desc limit 1",
                t.c.getId(), ct.key);
        if (rows.isEmpty()) throw bad(BAD_CODE);
        Map<String, Object> row = rows.get(0);
        long id = ((Number) row.get("id")).longValue();
        int attempts = ((Number) row.get("attempts")).intValue();
        if (attempts >= MAX_WRONG) throw bad("Too many wrong tries. Please ask for a new code.");
        if (!encoder.matches(otp, String.valueOf(row.get("code_hash")))) {
            jdbc.update("update status_otp set attempts = attempts + 1 where id = ?", id);
            audit.record("public", "STATUS_CODE_WRONG", "CASE", t.c.getCode(), null);
            throw bad(BAD_CODE);
        }
        jdbc.update("update status_otp set used = true where id = ?", id);
        long ttl = viewMinutes() * 60_000L;
        events.save(new CaseEvent(t.c.getId(), null, EventType.NOTE,
                "The status was checked on the public page (confirmed by " + (tg ? "Telegram" : t.email ? "email" : "phone") + ")", "public"));
        audit.record("public", "STATUS_VERIFIED", "CASE", t.c.getCode(), tg ? "telegram" : t.email ? "email" : "phone");
        return new PublicCaseStatus.Verified(toStatus(t.c), jwt.createView(t.c.getId(), ttl), Instant.now().plusMillis(ttl));
    }

    // ---- step 3: look again until the time is over ----

    @Transactional(readOnly = true)
    public PublicCaseStatus.Verified view(String token) {
        try {
            Claims c = jwt.parse(token);
            Long caseId = jwt.parseView(token);
            ChurchCase cs = cases.findById(caseId).orElseThrow(() -> new JwtException("no case"));
            return new PublicCaseStatus.Verified(toStatus(cs), token, c.getExpiration().toInstant());
        } catch (JwtException | IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Your time is over. Please check your case again.");
        }
    }

    // ---- helpers ----

    private record Target(ChurchCase c, Person person, String to, boolean email) {}

    /** email: the lower-case address; phone: the last 9 digits (so 0911…, 251911… and +251911… are the same). */
    private record Contact(boolean email, String key) {
        static Contact parse(String raw) {
            String c = raw == null ? "" : raw.trim();
            if (c.contains("@")) return c.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+") ? new Contact(true, c.toLowerCase(Locale.ROOT)) : null;
            String l9 = last9(c);
            return l9 == null ? null : new Contact(false, l9);
        }
    }

    /** The case, and the person on it, that the contact belongs to. Null when nothing matches. */
    private Target find(String rawCode, Contact ct) {
        String code = clean(rawCode);
        if (ct == null || code.isEmpty()) return null;
        ChurchCase c = cases.findByCode(code).orElse(null);
        if (c == null) return null;
        for (CaseParty cp : c.getParties()) {
            if (cp.getRole() != PartyRole.COMPLAINANT) continue;
            Person p = cp.getPerson();
            if (ct.email) {
                if (p.getEmail() != null && p.getEmail().trim().equalsIgnoreCase(ct.key)) return new Target(c, p, p.getEmail().trim(), true);
            } else if (ct.key.equals(last9(p.getPhone()))) {
                String to = Phones.toInternational(p.getPhone());
                if (to != null) return new Target(c, p, to, false);
            } else {
                for (String x : p.getExtraPhoneList()) if (ct.key.equals(last9(x)) && Phones.toInternational(x) != null) return new Target(c, p, Phones.toInternational(x), false);
            }
        }
        return null;
    }

    private PublicCaseStatus toStatus(ChurchCase c) {
        List<PublicCaseStatus.IssueLine> lines = c.getIssues().stream().map(i -> new PublicCaseStatus.IssueLine(i.getCategory(), i.getStatus().name())).toList();
        int resolved = (int) c.getIssues().stream().filter(i -> i.getStatus().name().equals("RESOLVED")).count();
        Appointment next = appointments.findByCaseIdAndStatus(c.getId(), AppointmentStatus.BOOKED).stream()
                .filter(a -> !a.getDate().isBefore(com.churchdesk.util.Times.today())).min((a, b) -> a.getDate().compareTo(b.getDate())).orElse(null);
        // the history, in plain words only: what happened and when. Staff notes, names and files are never shown.
        List<PublicCaseStatus.Step> steps = new java.util.ArrayList<>();
        steps.add(new PublicCaseStatus.Step("REGISTERED", c.getCreatedAt()));
        Instant updated = c.getCreatedAt();
        for (var e : events.findByCaseIdOrderByCreatedAtDescIdDesc(c.getId()).reversed()) {
            String kind = switch (e.getType()) {
                case REFERRED, SUBCITY_REFERRAL -> "REFERRED";
                case COURT -> "COURT";
                case INVESTIGATION -> "REVIEW";
                case RESOLVED -> "RESOLVED";
                case APPOINTMENT -> "APPOINTMENT";
                default -> null;
            };
            if (kind == null) continue;
            steps.add(new PublicCaseStatus.Step(kind, e.getCreatedAt()));
            if (e.getCreatedAt().isAfter(updated)) updated = e.getCreatedAt();
        }
        return new PublicCaseStatus(c.getCode(), c.getStatus().name(), c.getIssues().size(), resolved,
                next == null ? null : next.getDate(), next == null ? null : next.getSpotNo(), lines, c.getReviewStatus() == ReviewStatus.PENDING,
                c.getCreatedAt(), updated, steps, telegram.publicLink(c.getId()));
    }

    private static String clean(String rawCode) { return rawCode == null ? "" : rawCode.replaceAll("[^A-Za-z0-9]", "").toUpperCase(Locale.ROOT); }

    private static String last9(String raw) {
        if (raw == null) return null;
        String d = raw.replaceAll("[^0-9]", "");
        return d.length() < 9 ? null : d.substring(d.length() - 9);
    }

    private static ResponseStatusException bad(String msg) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, msg); }

    private String publicBase() {
        String base = settings.get(AppointmentService.PUBLIC_URL, "").trim();
        return base.isEmpty() ? null : base.replaceAll("/+$", "");
    }

    private static String codeSubject(String lang) {
        return switch (lang) { case "EN" -> "Your verification code"; default -> "የማረጋገጫ ኮድዎ"; };
    }

    private static String codeText(String lang, String name, String otp, int minutes) {
        String who = name == null || name.isBlank() ? null : name.trim();
        String am = (who == null ? "ውድ ደንበኛችን፣" : "ውድ " + who + "፣") + " የማረጋገጫ ኮድዎ " + otp + " ነው። ለ" + minutes + " ደቂቃ ብቻ ያገለግላል። ለማንም አይስጡ። — የአዲስ አበባ ሀገረ ስብከት";
        String en = (who == null ? "Dear customer," : "Dear " + who + ",") + " your verification code is " + otp + ". It is valid for " + minutes + " minutes. Do not share it with anyone. — Addis Ababa Diocese";
        return "EN".equals(lang) ? en : am;
    }

    private void throttle(String who) {
        long now = Instant.now().toEpochMilli();
        Deque<Long> q = tries.computeIfAbsent(who, k -> new ArrayDeque<>());
        synchronized (q) {
            while (!q.isEmpty() && now - q.peekFirst() > WINDOW_MS) q.pollFirst();
            if (q.size() >= MAX_TRIES) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many tries. Please wait a few minutes and try again.");
            q.addLast(now);
        }
        if (tries.size() > 5000) tries.entrySet().removeIf(e -> e.getValue().isEmpty());
    }
}
