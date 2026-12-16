package com.churchdesk.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.sql.Timestamp;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import com.churchdesk.util.Times;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.TreeSet;
import com.churchdesk.dto.request.AnnouncementSendIn;
import com.churchdesk.dto.request.AnnouncementTemplateIn;
import com.churchdesk.dto.response.AnnouncementDto;
import com.churchdesk.enums.AppointmentStatus;
import com.churchdesk.enums.CaseStatus;
import com.churchdesk.model.Announcement;
import com.churchdesk.model.AnnouncementTemplate;
import com.churchdesk.model.AppUser;
import com.churchdesk.model.ChurchCase;
import com.churchdesk.repository.AnnouncementRepository;
import com.churchdesk.repository.AnnouncementTemplateRepository;
import com.churchdesk.repository.AppointmentRepository;
import com.churchdesk.repository.ChurchCaseRepository;

/** Tell customers something that affects them (an appointment moved, the office closed). Texts come from templates that staff can edit. */
@Service
public class AnnouncementService {
    private static final DateTimeFormatter EN_DATE = DateTimeFormatter.ofPattern("EEE d MMM yyyy", Locale.ENGLISH);

    private final AnnouncementTemplateRepository templates;
    private final AnnouncementRepository log;
    private final AppointmentRepository appointments;
    private final ChurchCaseRepository cases;
    private final SmsService sms;
    private final AuditService audit;
    private final JdbcTemplate jdbc;

    public AnnouncementService(AnnouncementTemplateRepository templates, AnnouncementRepository log, AppointmentRepository appointments,
                               ChurchCaseRepository cases, SmsService sms, AuditService audit, JdbcTemplate jdbc) {
        this.templates = templates; this.log = log; this.appointments = appointments; this.cases = cases; this.sms = sms; this.audit = audit; this.jdbc = jdbc;
    }

    // ---- templates ----

    @Transactional(readOnly = true)
    public List<AnnouncementDto.Template> templates() {
        return templates.findAllByOrderBySortNoAscIdAsc().stream().map(AnnouncementService::dto).toList();
    }

    @Transactional
    public AnnouncementDto.Template addTemplate(AnnouncementTemplateIn in, AppUser me) {
        AnnouncementTemplate t = new AnnouncementTemplate();
        fill(t, in);
        t.setSortNo((int) templates.count() + 1);
        t = templates.save(t);
        audit.record(me.getUsername(), "ANNOUNCEMENT_TEMPLATE_SAVED", "ANNOUNCEMENT", t.getName(), null);
        return dto(t);
    }

    @Transactional
    public void deleteTemplate(Long id, AppUser me) {
        AnnouncementTemplate t = templates.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Not found"));
        templates.delete(t);
        audit.record(me.getUsername(), "ANNOUNCEMENT_TEMPLATE_DELETED", "ANNOUNCEMENT", t.getName(), null);
    }

    private static void fill(AnnouncementTemplate t, AnnouncementTemplateIn in) {
        t.setName(in.name().trim());
        t.setSubjectAm(blank(in.subjectAm())); t.setSubjectEn(blank(in.subjectEn()));
        t.setBodyAm(blank(in.bodyAm())); t.setBodyEn(blank(in.bodyEn()));
    }

    private static AnnouncementDto.Template dto(AnnouncementTemplate t) {
        return new AnnouncementDto.Template(t.getId(), t.getName(), t.getSubjectAm(), t.getSubjectEn(), t.getBodyAm(), t.getBodyEn());
    }

    // ---- who it reaches ----

    /** The cases an audience reaches: with an appointment booked on that date, or the one case with that code. */
    @Transactional(readOnly = true)
    public AnnouncementDto.Reach reach(String audience, LocalDate date, String code) {
        List<ChurchCase> list = audience(audience, date, code);
        return new AnnouncementDto.Reach(list.size(), list.stream().map(ChurchCase::getCode).limit(50).toList());
    }

    private List<ChurchCase> audience(String audience, LocalDate date, String code) {
        if ("ALL".equals(audience)) return cases.findAll().stream().filter(c -> c.getStatus() != CaseStatus.RESOLVED).toList();
        if ("CASES".equals(audience)) {
            List<ChurchCase> some = new ArrayList<>();
            if (code != null) for (String part : code.split("[,;\\s]+")) {
                String clean = part.replaceAll("[^A-Za-z0-9]", "").toUpperCase(Locale.ROOT);
                if (!clean.isEmpty()) cases.findByCode(clean).filter(c -> !some.contains(c)).ifPresent(some::add);
            }
            return some;
        }
        if ("CASE".equals(audience)) {
            String clean = code == null ? "" : code.replaceAll("[^A-Za-z0-9]", "").toUpperCase(Locale.ROOT);
            return clean.isEmpty() ? List.of() : cases.findByCode(clean).map(List::of).orElse(List.of());
        }
        if (date == null) return List.of();
        TreeSet<Long> ids = new TreeSet<>();
        appointments.findByDateAndStatus(date, AppointmentStatus.BOOKED).forEach(a -> ids.add(a.getCaseId()));
        List<ChurchCase> out = new ArrayList<>();
        for (Long id : ids) cases.findById(id).ifPresent(out::add);
        return out;
    }

    // ---- sending ----

    /** Sends the text to everyone the audience reaches. One failed case never stops the others. */
    @Transactional
    public AnnouncementDto.Result send(AnnouncementSendIn in, AppUser me) {
        if (in.sendOn() != null) {
            LocalTime tm = in.sendTime() == null || in.sendTime().isBlank() ? LocalTime.of(8, 0) : LocalTime.parse(in.sendTime());
            Instant at = LocalDateTime.of(in.sendOn(), tm).atZone(Times.ZONE).toInstant();
            if (at.isAfter(Instant.now().plusSeconds(60))) return schedule(in, me, at);
        }
        return sendNow(in, me.getUsername());
    }

    private AnnouncementDto.Result schedule(AnnouncementSendIn in, AppUser me, Instant at) {
        if (blank(in.bodyAm()).isEmpty() && blank(in.bodyEn()).isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please write the message.");
        if (blank(in.subjectAm()).isEmpty() && blank(in.subjectEn()).isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please write a title for the message.");
        if ("DATE".equals(in.audience()) && in.date() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose the day of the appointments.");
        int now = 0;
        if ("CASE".equals(in.audience()) || "CASES".equals(in.audience())) {
            now = audience(in.audience(), in.date(), in.code()).size();
            if (now == 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No case matches. Check the case number.");
        }
        jdbc.update("insert into announcement_scheduled (audience, for_date, code, subject_am, subject_en, body_am, body_en, channel, send_at, created_by) values (?,?,?,?,?,?,?,?,?,?)",
                in.audience(), in.date() == null ? null : java.sql.Date.valueOf(in.date()), blank(in.code()).isEmpty() ? null : blank(in.code()),
                blank(in.subjectAm()), blank(in.subjectEn()), blank(in.bodyAm()), blank(in.bodyEn()), in.channel() == null || in.channel().isBlank() ? null : in.channel(),
                Timestamp.from(at), me.getUsername());
        audit.record(me.getUsername(), "ANNOUNCEMENT_SCHEDULED", "ANNOUNCEMENT", !blank(in.subjectEn()).isEmpty() ? blank(in.subjectEn()) : blank(in.subjectAm()), "to go out at " + at);
        return new AnnouncementDto.Result(now, 0, at);
    }

    /** Every minute: send what was scheduled and is now due. Also checked whenever the page is opened, in case the server was asleep. */
    @Scheduled(initialDelay = 30_000, fixedDelay = 60_000) @Transactional
    public void sendDue() {
        List<Object[]> due = jdbc.query("select id, audience, for_date, code, subject_am, subject_en, body_am, body_en, channel, created_by from announcement_scheduled where status = 'PENDING' and send_at <= now() order by send_at",
                (rs, n) -> new Object[]{rs.getLong(1), rs.getString(2), rs.getDate(3), rs.getString(4), rs.getString(5), rs.getString(6), rs.getString(7), rs.getString(8), rs.getString(9), rs.getString(10)});
        for (Object[] r : due) {
            Long id = (Long) r[0];
            if (jdbc.update("update announcement_scheduled set status = 'SENDING' where id = ? and status = 'PENDING'", id) == 0) continue;   // another run took it
            String status, result;
            try {
                AnnouncementSendIn in = new AnnouncementSendIn((String) r[1], r[2] == null ? null : ((java.sql.Date) r[2]).toLocalDate(), (String) r[3],
                        (String) r[4], (String) r[5], (String) r[6], (String) r[7], r[8] == null ? "" : (String) r[8], null, null);
                AnnouncementDto.Result res = sendNow(in, (String) r[9]);
                status = "SENT"; result = "Reached " + res.reached() + " of " + res.cases() + " cases";
            } catch (Exception e) {
                status = "FAILED"; result = e instanceof ResponseStatusException rse && rse.getReason() != null ? rse.getReason() : String.valueOf(e.getMessage());
            }
            jdbc.update("update announcement_scheduled set status = ?, result = ? where id = ?", status, result == null ? null : result.substring(0, Math.min(300, result.length())), id);
        }
    }

    @Transactional(readOnly = true)
    public List<AnnouncementDto.Scheduled> scheduled() {
        return jdbc.query("select id, coalesce(nullif(subject_en, ''), subject_am), audience, send_at, status, result, created_by from announcement_scheduled where status in ('PENDING','SENDING') or send_at > now() - interval '14 days' order by send_at desc limit 40",
                (rs, n) -> new AnnouncementDto.Scheduled(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getTimestamp(4).toInstant(), rs.getString(5), rs.getString(6), rs.getString(7)));
    }

    @Transactional
    public void cancelScheduled(Long id, AppUser me) {
        if (jdbc.update("update announcement_scheduled set status = 'CANCELLED' where id = ? and status = 'PENDING'", id) == 0)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This announcement was already sent or cancelled.");
        audit.record(me.getUsername(), "ANNOUNCEMENT_SCHEDULE_CANCELLED", "ANNOUNCEMENT", String.valueOf(id), null);
    }

    @Transactional
    public AnnouncementDto.Result sendNow(AnnouncementSendIn in, String username) {
        boolean anyAm = !blank(in.bodyAm()).isEmpty(), anyEn = !blank(in.bodyEn()).isEmpty();
        if (!anyAm && !anyEn) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please write the message.");
        if (blank(in.subjectAm()).isEmpty() && blank(in.subjectEn()).isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please write a title for the message.");
        List<ChurchCase> list = audience(in.audience(), in.date(), in.code());
        if (list.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No case matches. Check the date or the case number.");
        int cap = "ALL".equals(in.audience()) ? 500 : 100;
        if (list.size() > cap) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That is " + list.size() + " cases. Please send to a smaller group (at most " + cap + ").");
        String channel = in.channel() == null || in.channel().isBlank() ? null : in.channel();
        SmsService.Notice notice = new SmsService.Notice(blank(in.subjectAm()), blank(in.subjectEn()), blank(in.bodyAm()), blank(in.bodyEn()),
                in.date() == null ? "" : in.date().toString(), in.date() == null ? "" : in.date().format(EN_DATE));
        int reached = 0;
        for (ChurchCase c : list) {
            int[] r = sms.sendNotice(c, username, channel, notice);
            if (r[0] > 0) reached++;
        }
        String subject = !blank(in.subjectEn()).isEmpty() ? blank(in.subjectEn()) : blank(in.subjectAm());
        String who = switch (in.audience()) {
            case "CASE" -> "Case " + list.get(0).getCode();
            case "CASES" -> "Chosen cases (" + list.size() + ")";
            case "ALL" -> "Everyone with an open case";
            default -> "Appointments on " + in.date();
        };
        log.save(new Announcement(subject, who, list.size(), reached, username));
        audit.record(username, "ANNOUNCEMENT_SENT", "ANNOUNCEMENT", subject, who + ": " + reached + " of " + list.size() + " cases reached");
        return new AnnouncementDto.Result(list.size(), reached, null);
    }

    @Transactional
    public List<AnnouncementDto> history() {
        try { sendDue(); } catch (Exception ignored) { /* the page must still open */ }
        return log.findTop30ByOrderByIdDesc().stream()
                .map(a -> new AnnouncementDto(a.getId(), a.getSubject(), a.getAudience(), a.getCasesCount(), a.getSentCount(), a.getSentBy(), a.getCreatedAt())).toList();
    }

    private static String blank(String s) { return s == null ? "" : s.trim(); }
}
