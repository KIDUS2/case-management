package com.churchdesk.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import com.churchdesk.dto.response.SmsLogItem;
import com.churchdesk.enums.AppointmentStatus;
import com.churchdesk.enums.EventType;
import com.churchdesk.enums.PartyRole;
import com.churchdesk.model.Appointment;
import com.churchdesk.model.AppUser;
import com.churchdesk.model.CaseEvent;
import com.churchdesk.model.CaseParty;
import com.churchdesk.model.ChurchCase;
import com.churchdesk.model.Person;
import com.churchdesk.model.SmsMessage;
import com.churchdesk.repository.AppointmentRepository;
import com.churchdesk.repository.CaseEventRepository;
import com.churchdesk.repository.ChurchCaseRepository;
import com.churchdesk.repository.SmsMessageRepository;
import com.churchdesk.util.Phones;

/**
 * Texts the person who brought the case with their case number (and appointment, if they have one). A text that
 * cannot be sent never stops a case from being registered: it is logged and the desk can send it again.
 */
@Service
public class SmsService {
    private static final Logger log = LoggerFactory.getLogger(SmsService.class);
    private static final DateTimeFormatter EN_DATE = DateTimeFormatter.ofPattern("EEE d MMM yyyy", Locale.ENGLISH);

    private final SmsGateway gateway;
    private final EmailSender email;
    private final SmsMessageRepository messages;
    private final AppointmentRepository appointments;
    private final CaseEventRepository events;
    private final ChurchCaseRepository cases;
    private final SettingService settings;
    private final AccessService access;
    private final AuditService audit;
    private final String envPublicUrl;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;

    public SmsService(SmsGateway gateway, EmailSender email, SmsMessageRepository messages, AppointmentRepository appointments,
                      CaseEventRepository events, ChurchCaseRepository cases, SettingService settings, AccessService access, AuditService audit,
                      org.springframework.jdbc.core.JdbcTemplate jdbc, @Value("${app.public-url:}") String envPublicUrl) {
        this.gateway = gateway; this.email = email; this.messages = messages; this.appointments = appointments; this.events = events;
        this.cases = cases; this.settings = settings; this.access = access; this.audit = audit; this.envPublicUrl = envPublicUrl; this.jdbc = jdbc;
    }

    public String mode() { return gateway.mode(); }
    public String emailMode() { return email.mode(); }

    /** Sends the case number to every complainant, by the channel the administrator chose. Returns how many messages went out. */
    @Transactional
    public int sendCaseNumber(ChurchCase c, String actor) { return sendCaseNumber(c, actor, null); }

    /** channel: SMS, EMAIL or BOTH; null means the administrator's setting. Whatever the person has on file is used. */
    @Transactional
    public int sendCaseNumber(ChurchCase c, String actor, String channel) {
        // With no channel given, the administrator's settings decide. A channel chosen by staff is used exactly as chosen.
        String ch = channel != null ? channel : settings.get(AppointmentService.NOTIFY_CHANNEL, "EMAIL");
        boolean fallback = channel == null && !"false".equals(settings.get(AppointmentService.NOTIFY_FALLBACK, "true"));
        List<Appointment> appts = appointments.findByCaseIdAndStatus(c.getId(), AppointmentStatus.BOOKED);
        // One entry per complainant: their mobile number (if valid) and email address (if valid).
        Map<String, String[]> people = new LinkedHashMap<>();
        for (CaseParty p : c.getParties()) {
            if (p.getRole() != PartyRole.COMPLAINANT) continue;
            Person who = p.getPerson();
            String phone = Phones.toInternational(who.getPhone());
            String mail = who.getEmail() == null ? "" : who.getEmail().trim().toLowerCase(Locale.ROOT);
            if (!mail.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")) mail = null;
            if (phone == null && mail == null) continue;
            people.putIfAbsent(mail != null ? mail : phone, new String[] { phone, mail, who.getFullName(), MessageLanguage.of(who, settings) });
        }
        int sent = 0, wanted = 0, byMailCount = 0, bySmsCount = 0;
        for (String[] who : people.values()) {
            String phone = who[0], mail = who[1];
            String lang = who[3];
            String text = compose(lang, who[2], c.getCode(), appts); // the same words by text and by email, with the person's name
            String html = EmailTemplates.caseNumber(lang, who[2], c.getCode(), appts, trackLink(), publicBase());
            wanted++;
            boolean ok = false;
            switch (ch) {
                case "BOTH" -> {
                    boolean a = phone != null && deliver(c.getId(), phone, text);
                    boolean b = mail != null && deliverEmail(c.getId(), mail, text, html, lang);
                    if (a) bySmsCount++; if (b) byMailCount++; ok = a || b;
                }
                case "SMS" -> {
                    if (phone != null && deliver(c.getId(), phone, text)) { ok = true; bySmsCount++; }
                    else if (fallback && mail != null && deliverEmail(c.getId(), mail, text, html, lang)) { ok = true; byMailCount++; }
                }
                default -> { // EMAIL first
                    if (mail != null && deliverEmail(c.getId(), mail, text, html, lang)) { ok = true; byMailCount++; }
                    else if (fallback && phone != null && deliver(c.getId(), phone, text)) { ok = true; bySmsCount++; }
                }
            }
            if (ok) sent++;
        }
        String how = byMailCount > 0 && bySmsCount > 0 ? "email and text message" : byMailCount > 0 ? "email" : "text message";
        if (wanted > 0)
            events.save(new CaseEvent(c.getId(), null, EventType.SMS,
                    sent == wanted ? "Case number sent by " + how : "Case number could not be sent to everyone (" + sent + " of " + wanted + ")", actor));
        return sent;
    }

    /** Staff press "Send again" (by text, by email, or both). The log of a failed try is kept, so the reason can be seen. */
    @Transactional(noRollbackFor = ResponseStatusException.class)
    public int resend(Long caseId, String channel, AppUser actor) {
        if (channel != null && !channel.matches("SMS|EMAIL|BOTH")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown channel");
        ChurchCase c = cases.findById(caseId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Case not found"));
        access.assertCanView(c, actor);
        int sent = sendCaseNumber(c, actor.getUsername(), channel);
        // The desk is expected to check the person's identity first; this record shows who sent the case number again, and when.
        audit.record(actor.getUsername(), "CASE_NUMBER_RESENT", "CASE", c.getCode(), channel == null ? "settings" : channel);
        if (sent == 0) {
            // say why: the newest failed message of this case carries the reason
            String why = messages.findByCaseIdOrderByIdDesc(caseId).stream().filter(m -> "FAILED".equals(m.getStatus())).findFirst()
                    .map(SmsMessage::getError).orElse(null);
            String base = "EMAIL".equals(channel) ? "No email could be sent." : "SMS".equals(channel) ? "No text could be sent."
                    : "Nothing could be sent.";
            String hint = why != null ? " Reason: " + why
                    : "EMAIL".equals(channel) ? " Check that the person has a valid email address."
                    : "SMS".equals(channel) ? " Check that the person has a valid mobile number (like 0911 23 45 67)."
                    : " Check that the person has a valid mobile number or email address.";
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, base + hint);
        }
        return sent;
    }

    /** How often the case number went out again after the first time, who did it last, and how many messages reached or missed the person. */
    public record SendStats(int resent, java.time.Instant lastResentAt, String lastResentBy, int delivered, int failed) {}

    @Transactional(readOnly = true)
    public SendStats stats(Long caseId, AppUser actor) {
        ChurchCase c = cases.findById(caseId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Case not found"));
        access.assertCanView(c, actor);
        var r = jdbc.query("select count(*), max(at), (select a2.username from audit_log a2 where a2.action = 'CASE_NUMBER_RESENT' and a2.entity_id = ? order by a2.at desc, a2.id desc limit 1) from audit_log where action = 'CASE_NUMBER_RESENT' and entity_id = ?",
                (rs, n) -> new Object[]{rs.getInt(1), rs.getTimestamp(2), rs.getString(3)}, c.getCode(), c.getCode()).get(0);
        int delivered = 0, failed = 0;
        for (SmsMessage m : messages.findByCaseIdOrderByIdDesc(caseId)) { if ("FAILED".equals(m.getStatus())) failed++; else delivered++; }
        return new SendStats((Integer) r[0], r[1] == null ? null : ((java.sql.Timestamp) r[1]).toInstant(), (String) r[2], delivered, failed);
    }

    @Transactional(readOnly = true)
    public List<SmsLogItem> history(Long caseId, AppUser actor) {
        ChurchCase c = cases.findById(caseId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Case not found"));
        access.assertCanView(c, actor);
        List<SmsLogItem> out = new ArrayList<>();
        for (SmsMessage m : messages.findByCaseIdOrderByIdDesc(caseId))
            out.add(new SmsLogItem(m.getChannel(), m.getPhone(), m.getBody(), m.getStatus(), m.getError(), m.getCreatedAt()));
        return out;
    }


    /** What an announcement says: a subject and a body in each language. {name}, {code} and {date} are filled in for each person. */
    public record Notice(String subjectAm, String subjectEn, String bodyAm, String bodyEn, java.time.LocalDate date) {}

    /**
     * Sends an announcement to every complainant of the case, in each person's own language, by the administrator's channel
     * (email first, text as the backup) unless staff chose one. Returns how many people were reached; also writes it in the case history.
     */
    @Transactional
    public int[] sendNotice(ChurchCase c, String actor, String channel, Notice n) {
        String ch = channel != null ? channel : settings.get(AppointmentService.NOTIFY_CHANNEL, "EMAIL");
        boolean fallback = channel == null && !"false".equals(settings.get(AppointmentService.NOTIFY_FALLBACK, "true"));
        Map<String, String[]> people = new LinkedHashMap<>();
        for (CaseParty p : c.getParties()) {
            if (p.getRole() != PartyRole.COMPLAINANT) continue;
            Person who = p.getPerson();
            String phone = Phones.toInternational(who.getPhone());
            String mail = who.getEmail() == null ? "" : who.getEmail().trim().toLowerCase(Locale.ROOT);
            if (!mail.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")) mail = null;
            if (phone == null && mail == null) continue;
            people.putIfAbsent(mail != null ? mail : phone, new String[] { phone, mail, who.getFullName(), MessageLanguage.of(who, settings) });
        }
        int sent = 0, wanted = 0;
        for (String[] who : people.values()) {
            String phone = who[0], mail = who[1], lang = who[3];
            boolean en = "EN".equals(lang);
            // {date} is the day chosen for the announcement, or else this case's own appointment day; Amharic always gets an Ethiopian date
            java.time.LocalDate day = n.date() != null ? n.date() : appointments.findByCaseIdAndStatus(c.getId(), AppointmentStatus.BOOKED).stream().map(Appointment::getDate).min(java.util.Comparator.naturalOrder()).orElse(null);
            String dateText = day == null ? "" : en ? day.format(EN_DATE) : com.churchdesk.util.EthCal.amharic(day);
            String subject = fill(en ? orElse(n.subjectEn(), n.subjectAm()) : orElse(n.subjectAm(), n.subjectEn()), who[2], com.churchdesk.util.EthCal.code(c.getCode()), dateText);
            String body = fill(en ? orElse(n.bodyEn(), n.bodyAm()) : orElse(n.bodyAm(), n.bodyEn()), who[2], com.churchdesk.util.EthCal.code(c.getCode()), dateText);
            String text = (who[2] == null || who[2].isBlank() ? (en ? "Dear customer, " : "ውድ ደንበኛችን፣ ") : (en ? "Dear " + who[2].trim() + ", " : "ውድ " + who[2].trim() + "፣ "))
                    + body + (en ? " — Addis Ababa Diocese" : " — የአዲስ አበባ ሀገረ ስብከት");
            String html = EmailTemplates.notice(lang, who[2], subject, body, trackLink(), publicBase());
            wanted++;
            boolean ok = false;
            switch (ch) {
                case "BOTH" -> {
                    boolean a = phone != null && deliver(c.getId(), phone, text);
                    boolean b = mail != null && deliverEmail(c.getId(), mail, subject, text, html, lang);
                    ok = a || b;
                }
                case "SMS" -> ok = (phone != null && deliver(c.getId(), phone, text)) || (fallback && mail != null && deliverEmail(c.getId(), mail, subject, text, html, lang));
                default -> ok = (mail != null && deliverEmail(c.getId(), mail, subject, text, html, lang)) || (fallback && phone != null && deliver(c.getId(), phone, text));
            }
            if (ok) sent++;
        }
        events.save(new CaseEvent(c.getId(), null, EventType.SMS,
                "Announcement: " + orElse(n.subjectEn(), n.subjectAm()) + (sent == wanted ? " (sent)" : " (reached " + sent + " of " + wanted + ")"), actor));
        return new int[] { sent, wanted };
    }

    private static String orElse(String a, String b) { return a != null && !a.isBlank() ? a : (b == null ? "" : b); }

    private static String fill(String tpl, String name, String code, String date) {
        return tpl.replace("{name}", name == null ? "" : name.trim()).replace("{code}", code == null ? "" : code).replace("{date}", date == null ? "" : date);
    }

    // ---- one text to many typed phone numbers (people who are not in the system) ----

    public static final int BULK_MAX = 100;
    public record BulkResult(int sent, int failed, boolean onlyLogged, int duplicates, List<String> invalid) {}

    /** numbers: one per line, or separated by commas or semicolons. Each is checked, written once, and logged with who sent it. */
    @Transactional
    public BulkResult sendBulk(String numbers, String text, String actor) {
        String body = text == null ? "" : text.trim();
        if (body.isEmpty()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Please write the message");
        if (body.length() > 600) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "The message is too long (600 characters at most)");
        java.util.LinkedHashSet<String> ok = new java.util.LinkedHashSet<>();
        List<String> invalid = new java.util.ArrayList<>();
        int dup = 0;
        for (String part : (numbers == null ? "" : numbers).split("[,;\\n\\r]+")) {
            if (part.isBlank()) continue;
            String n = Phones.toInternational(part);
            if (n == null || !Phones.isMobile(part)) { invalid.add(part.trim()); continue; }
            if (!ok.add(n)) dup++;
        }
        if (ok.isEmpty()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Please give at least one valid phone number (09… or 07…)");
        if (ok.size() > BULK_MAX) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "At most " + BULK_MAX + " numbers in one send. You gave " + ok.size() + ".");
        boolean logged = "log".equals(gateway.mode());
        int sent = 0, failed = 0;
        for (String n : ok) {
            try {
                gateway.send(n, body);
                messages.save(new SmsMessage(null, "SMS", n, body, logged ? "LOGGED" : "SENT", null).by(actor));
                sent++;
            } catch (Exception e) {
                log.warn("Bulk SMS to {} failed: {}", n, e.getMessage());
                messages.save(new SmsMessage(null, "SMS", n, body, "FAILED", shorten(e)).by(actor));
                failed++;
            }
        }
        return new BulkResult(sent, failed, logged, dup, invalid);
    }

    public record Each(String phone, String text) {}

    /** A message of its own for each number (for example "Dear A, …" and "Dear B, …"). Same limits and the same log as the bulk send. */
    public BulkResult sendEach(List<Each> items, String actor) {
        if (items == null || items.isEmpty()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Please add at least one phone number with its message");
        java.util.LinkedHashMap<String, Each> ok = new java.util.LinkedHashMap<>();
        List<String> invalid = new java.util.ArrayList<>();
        int dup = 0;
        for (Each e : items) {
            String raw = e == null || e.phone() == null ? "" : e.phone().trim();
            String text = e == null || e.text() == null ? "" : e.text().trim();
            String n = Phones.toInternational(raw);
            if (n == null || !Phones.isMobile(raw)) { invalid.add(raw); continue; }
            if (text.isEmpty()) { invalid.add(raw + " (no message)"); continue; }
            if (text.length() > 600) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "The message for " + raw + " is too long (600 characters at most)");
            if (ok.putIfAbsent(n + "\u0000" + text, new Each(n, text)) != null) dup++;
        }
        if (ok.isEmpty()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Please give at least one valid phone number (09… or 07…) with its message");
        if (ok.size() > BULK_MAX) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "At most " + BULK_MAX + " messages in one send. You gave " + ok.size());
        boolean logged = "log".equals(gateway.mode());
        int sent = 0, failed = 0;
        for (Each e : ok.values()) {
            try {
                gateway.send(e.phone(), e.text());
                messages.save(new SmsMessage(null, "SMS", e.phone(), e.text(), logged ? "LOGGED" : "SENT", null).by(actor));
                sent++;
            } catch (Exception ex) {
                log.warn("SMS to {} failed: {}", e.phone(), ex.getMessage());
                messages.save(new SmsMessage(null, "SMS", e.phone(), e.text(), "FAILED", shorten(ex)).by(actor));
                failed++;
            }
        }
        return new BulkResult(sent, failed, logged, dup, invalid);
    }

    /** The log keeps the first 1000 characters of what was sent. */
    private static String keep(String t) { return t.length() > 1000 ? t.substring(0, 997) + "..." : t; }

    public record EmailEach(String to, String text) {}
    private static final java.util.regex.Pattern MAIL = java.util.regex.Pattern.compile("^[^@\\s,;]+@[^@\\s,;]+\\.[^@\\s,;]{2,}$");

    /** The same kind of send as the text messages, by email: a subject and a message for each address. */
    public BulkResult sendEmails(String subject, List<EmailEach> items, String actor) {
        String sub = subject == null ? "" : subject.trim();
        if (sub.isEmpty()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Please write the subject");
        if (sub.length() > 150) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "The subject is too long (150 characters at most)");
        if (items == null || items.isEmpty()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Please add at least one email address");
        java.util.LinkedHashMap<String, EmailEach> ok = new java.util.LinkedHashMap<>();
        List<String> invalid = new java.util.ArrayList<>();
        int dup = 0;
        for (EmailEach e : items) {
            String to = e == null || e.to() == null ? "" : e.to().trim();
            String text = e == null || e.text() == null ? "" : e.text().trim();
            if (!MAIL.matcher(to).matches() || to.length() > 160) { invalid.add(to); continue; }
            if (text.isEmpty()) { invalid.add(to + " (no message)"); continue; }
            if (text.length() > 5000) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "The message for " + to + " is too long (5000 characters at most)");
            if (ok.putIfAbsent(to.toLowerCase() + "\u0000" + text, new EmailEach(to, text)) != null) dup++;
        }
        if (ok.isEmpty()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Please give at least one valid email address with its message");
        if (ok.size() > BULK_MAX) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "At most " + BULK_MAX + " emails in one send. You gave " + ok.size());
        boolean logged = "log".equals(email.mode());
        int sent = 0, failed = 0;
        for (EmailEach e : ok.values()) {
            try {
                email.send(e.to(), sub, e.text(), null);
                messages.save(new SmsMessage(null, "EMAIL", e.to(), keep(sub + "\n\n" + e.text()), logged ? "LOGGED" : "SENT", null).by(actor));
                sent++;
            } catch (Exception ex) {
                log.warn("Email to {} failed: {}", e.to(), ex.getMessage());
                messages.save(new SmsMessage(null, "EMAIL", e.to(), keep(sub + "\n\n" + e.text()), "FAILED", shorten(ex)).by(actor));
                failed++;
            }
        }
        return new BulkResult(sent, failed, logged, dup, invalid);
    }

    private boolean deliver(Long caseId, String phone, String text) {
        try {
            gateway.send(phone, text);
            messages.save(new SmsMessage(caseId, "SMS", phone, text, "log".equals(gateway.mode()) ? "LOGGED" : "SENT", null));
            return true;
        } catch (Exception e) {
            log.warn("SMS to {} failed: {}", phone, e.getMessage());
            messages.save(new SmsMessage(caseId, "SMS", phone, text, "FAILED", shorten(e)));
            return false;
        }
    }

    private boolean deliverEmail(Long caseId, String to, String text, String html, String lang) { return deliverEmail(caseId, to, subject(lang), text, html, lang); }

    private boolean deliverEmail(Long caseId, String to, String subject, String text, String html, String lang) {
        try {
            email.send(to, subject, text, html, "EN".equals(lang) ? "Church Case Desk · Addis Ababa Diocese" : "የጉዳይ መከታተያ ዴስክ · የአዲስ አበባ ሀገረ ስብከት");
            messages.save(new SmsMessage(caseId, "EMAIL", to, text, "log".equals(email.mode()) ? "LOGGED" : "SENT", null));
            return true;
        } catch (Exception e) {
            log.warn("Email to {} failed: {}", to, e.getMessage());
            messages.save(new SmsMessage(caseId, "EMAIL", to, text, "FAILED", shorten(e)));
            return false;
        }
    }

    /** Sends one test email and says exactly what went wrong, so the administrator can fix the mail settings. */
    public Map<String, String> testEmail(String to) {
        String mode = email.mode();
        if ("log".equals(mode)) return Map.of("ok", "false", "mode", mode, "message", "Email is in log mode: nothing leaves the server. Set MAIL_MODE=smtp with MAIL_USERNAME and MAIL_PASSWORD on the server.");
        try {
            email.send(to, "Test email from the Church Case Desk", "This is a test. If you can read it, the mail settings work.");
            return Map.of("ok", "true", "mode", mode, "message", "Sent to " + to + ". Check the inbox (and the spam folder).");
        } catch (Exception e) {
            Throwable root = e; while (root.getCause() != null && root.getCause() != root) root = root.getCause();
            String why = shorten(e);
            if (root != e && root.getMessage() != null && !why.contains(root.getMessage())) why += " | " + root.getClass().getSimpleName() + ": " + root.getMessage();
            return Map.of("ok", "false", "mode", mode, "message", why.length() > 700 ? why.substring(0, 700) : why);
        }
    }

    private static String shorten(Exception e) {
        String err = String.valueOf(e.getMessage());
        if (err.contains("Authentication failed") || err.contains("535") || err.contains("Username and Password not accepted"))
            err = "The mail server refused the sign-in. Check the mail address and the Gmail app password in the server settings (MAIL_USERNAME, MAIL_PASSWORD). " + err;
        else if (err.contains("Couldn't connect") || err.contains("timed out") || err.contains("UnknownHost"))
            err = "Could not reach the mail server (smtp.gmail.com, port 587). " + err;
        return err.length() > 480 ? err.substring(0, 480) : err;
    }

    /** The page where the person follows their case: the address set by the administrator (or by the server), plus #track. */
    String trackLink() { String base = publicBase(); return base == null ? null : base + "/#track"; }

    /** The public address of the app without a trailing slash, or null when none is set. */
    String publicBase() {
        String base = settings.get(AppointmentService.PUBLIC_URL, "").trim();
        if (base.isEmpty()) base = envPublicUrl == null ? "" : envPublicUrl.trim();
        return base.isEmpty() ? null : base.replaceAll("/+$", "");
    }

    /** The email subject, in the person's language. */
    String subject(String lang) { return "EN".equals(lang) ? "Your case number" : "የጉዳይ ቁጥርዎ"; }

    /**
     * The words of the message, the same by text and by email: it greets the person by name and gives the case number
     * (and the appointment, if there is one), in ONE language: Amharic (the default) or English.
     */
    String compose(String lang, String name, String code, List<Appointment> appts) {
        String who = name == null || name.isBlank() ? null : name.trim();
        String link = trackLink();
        if ("EN".equals(lang)) {
            StringBuilder en = new StringBuilder(who == null ? "Dear customer," : "Dear " + who + ",")
                    .append(" the case you started is registered. Your case number is ").append(com.churchdesk.util.EthCal.code(code)).append('.');
            for (Appointment a : appts) en.append(" Please come on ").append(a.getDate().format(EN_DATE)).append(", spot number ").append(a.getSpotNo()).append('.');
            if (link != null) en.append(" Follow your case: ").append(link);
            return en.append(" — Addis Ababa Diocese").toString();
        }
        StringBuilder am = new StringBuilder(who == null ? "ውድ ደንበኛችን፣" : "ውድ " + who + "፣")
                .append(" ያስጀመሩት ጉዳይ ተመዝግቧል። የጉዳይ ቁጥርዎ ").append(com.churchdesk.util.EthCal.code(code)).append(" ነው።");
        for (Appointment a : appts) am.append(" እባክዎ በ").append(com.churchdesk.util.EthCal.amharic(a.getDate())).append(" ይምጡ፣ የቦታ ቁጥር ").append(a.getSpotNo()).append("።");
        if (link != null) am.append(" ጉዳይዎን እዚህ ይከታተሉ፦ ").append(link);
        return am.append(" — የአዲስ አበባ ሀገረ ስብከት").toString();
    }
}
