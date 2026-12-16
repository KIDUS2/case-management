package com.churchdesk.service;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDate;
import java.time.Instant;
import java.util.*;
import com.churchdesk.util.Times;

/** Watching how the employees are doing: evaluations every period, and a list of who needs the office's attention. */
@Service
public class MonitoringService {
    /** Flags: NEVER (never evaluated), OVERDUE (last evaluation is old), LOW (last score 1 or 2), FOLLOWUP (a follow-up date has come). */
    public record Row(Long personId, String name, String church, String subCity, String position, Integer lastScore, LocalDate lastOn, LocalDate nextFollowUp, List<String> flags) {}
    public record Counts(int employees, int never, int overdue, int low, int followUp, int fine) {}
    public record Overview(Counts counts, int months, List<Row> rows) {}
    public record Evaluation(Long id, String period, LocalDate evaluatedOn, int score, String strengths, String concerns, String plan, LocalDate followUpOn, boolean followUpDone, String evaluator, Instant createdAt) {}
    public record EvalIn(String period, LocalDate evaluatedOn, Integer score, String strengths, String concerns, String plan, LocalDate followUpOn) {}

    private static final List<String> NOT_STAFF = List.of("CHURCH_MEMBER", "RETIRED", "VOLUNTEER", "LEFT");
    private final JdbcTemplate jdbc;
    private final SettingService settings;
    private final AuditService audit;

    public MonitoringService(JdbcTemplate jdbc, SettingService settings, AuditService audit) { this.jdbc = jdbc; this.settings = settings; this.audit = audit; }

    @Transactional(readOnly = true)
    public Overview overview() {
        int months = Math.max(1, Math.min(60, settings.getInt("monitoring.months", 12)));
        LocalDate today = Times.today(), limit = today.minusMonths(months);
        String marks = String.join(",", Collections.nCopies(NOT_STAFF.size(), "?"));
        List<Row> rows = jdbc.query("select p.id, p.full_name, c.name, c.sub_city, p.position, "
                + "(select e.score from employee_evaluation e where e.person_id = p.id order by e.evaluated_on desc, e.id desc limit 1), "
                + "(select max(e.evaluated_on) from employee_evaluation e where e.person_id = p.id), "
                + "(select min(e.follow_up_on) from employee_evaluation e where e.person_id = p.id and e.follow_up_done = false and e.follow_up_on is not null) "
                + "from person p join church c on c.id = p.church_id where p.working_status not in (" + marks + ") order by p.full_name",
                (rs, n) -> {
                    Integer score = (Integer) rs.getObject(6);
                    LocalDate last = rs.getDate(7) == null ? null : rs.getDate(7).toLocalDate();
                    LocalDate follow = rs.getDate(8) == null ? null : rs.getDate(8).toLocalDate();
                    List<String> flags = new ArrayList<>();
                    if (last == null) flags.add("NEVER"); else if (last.isBefore(limit)) flags.add("OVERDUE");
                    if (score != null && score <= 2) flags.add("LOW");
                    if (follow != null && !follow.isAfter(today)) flags.add("FOLLOWUP");
                    return new Row(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5), score, last, follow, flags);
                }, NOT_STAFF.toArray());
        int never = 0, overdue = 0, low = 0, fu = 0, fine = 0;
        for (Row r : rows) {
            if (r.flags().contains("NEVER")) never++;
            if (r.flags().contains("OVERDUE")) overdue++;
            if (r.flags().contains("LOW")) low++;
            if (r.flags().contains("FOLLOWUP")) fu++;
            if (r.flags().isEmpty()) fine++;
        }
        return new Overview(new Counts(rows.size(), never, overdue, low, fu, fine), months, rows);
    }

    @Transactional(readOnly = true)
    public List<Evaluation> history(Long personId) {
        return jdbc.query("select id, period, evaluated_on, score, strengths, concerns, plan, follow_up_on, follow_up_done, evaluator, created_at from employee_evaluation where person_id = ? order by evaluated_on desc, id desc",
                (rs, n) -> new Evaluation(rs.getLong(1), rs.getString(2), rs.getDate(3).toLocalDate(), rs.getInt(4), rs.getString(5), rs.getString(6), rs.getString(7),
                        rs.getDate(8) == null ? null : rs.getDate(8).toLocalDate(), rs.getBoolean(9), rs.getString(10), rs.getTimestamp(11).toInstant()), personId);
    }

    @Transactional
    public void add(Long personId, EvalIn in, Authentication a) {
        if (jdbc.queryForObject("select count(*) from person where id = ?", Integer.class, personId) == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Employee not found");
        String period = in.period() == null ? "" : in.period().trim();
        if (period.isEmpty()) throw bad("Write the period this evaluation covers (for example 2026 first half)");
        if (period.length() > 60) throw bad("The period is too long");
        if (in.score() == null || in.score() < 1 || in.score() > 5) throw bad("Choose a score from 1 to 5");
        LocalDate on = in.evaluatedOn() == null ? Times.today() : in.evaluatedOn();
        if (on.isAfter(Times.today())) throw bad("The evaluation date cannot be in the future");
        if (in.followUpOn() != null && in.followUpOn().isBefore(on)) throw bad("The follow-up date must be after the evaluation date");
        if (in.score() <= 2 && clean(in.concerns()) == null) throw bad("For a low score, write what the concern is");
        jdbc.update("insert into employee_evaluation (person_id, period, evaluated_on, score, strengths, concerns, plan, follow_up_on, evaluator) values (?,?,?,?,?,?,?,?,?)",
                personId, period, java.sql.Date.valueOf(on), in.score(), clean(in.strengths()), clean(in.concerns()), clean(in.plan()),
                in.followUpOn() == null ? null : java.sql.Date.valueOf(in.followUpOn()), a.getName());
        audit.record(a.getName(), "EVALUATION_ADDED", "Person", String.valueOf(personId), period + " · score " + in.score());
    }

    @Transactional
    public void followedUp(Long id, Authentication a) {
        if (jdbc.update("update employee_evaluation set follow_up_done = true where id = ? and follow_up_done = false", id) == 0) throw bad("This follow-up is already done");
        audit.record(a.getName(), "EVALUATION_FOLLOWED_UP", "Evaluation", String.valueOf(id), null);
    }

    @Transactional
    public void delete(Long id, Authentication a) {
        if (jdbc.update("delete from employee_evaluation where id = ?", id) == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Evaluation not found");
        audit.record(a.getName(), "EVALUATION_DELETED", "Evaluation", String.valueOf(id), null);
    }

    private static String clean(String s) { if (s == null || s.isBlank()) return null; String t = s.trim(); return t.length() > 3000 ? t.substring(0, 3000) : t; }
    private static ResponseStatusException bad(String m) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, m); }
}
