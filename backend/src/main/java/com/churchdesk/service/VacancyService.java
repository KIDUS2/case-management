package com.churchdesk.service;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;

/** Open places: what each church needs (the template, plus its own changes) against who serves there now. */
@Service
public class VacancyService {
    public record Seat(String position, int required, int filled, int vacant, java.math.BigDecimal salary) {
        public Seat(String position, int required, int filled, int vacant) { this(position, required, filled, vacant, null); }
    }
    public record ChurchRow(Long churchId, String church, String subCity, List<Seat> seats, int required, int filled, int vacant) {}
    public record Overview(List<ChurchRow> churches, List<Seat> template, List<String> knownPositions) {}
    public record TemplateItem(String position, Integer seats, java.math.BigDecimal salary) {}
    public record ChurchItem(String position, Integer seats, java.math.BigDecimal salary) {}
    /** An open place for someone's position. salary: OK (pays at least as much), LOWER (pays less, not allowed) or UNKNOWN (no salary set yet). */
    public record Match(Long churchId, String church, String subCity, int vacant, String salary) {}

    private final JdbcTemplate db;
    private final AuditService audit;
    public VacancyService(JdbcTemplate db, AuditService audit) { this.db = db; this.audit = audit; }

    private static String key(String s) { return s == null ? "" : s.trim().toLowerCase(Locale.ROOT); }

    @Transactional(readOnly = true)
    public Overview overview() { return overview(false); }

    /** withSalary: the salaries of positions are the senior offices' business; other roles never get them. */
    @Transactional(readOnly = true)
    public Overview overview(boolean withSalary) {
        Map<String, String> label = new LinkedHashMap<>();   // lower-case key -> name as written in the template
        Map<String, Integer> tpl = new LinkedHashMap<>();
        Map<String, java.math.BigDecimal> tplSalary = new HashMap<>();
        db.query("select position, seats, salary from position_template order by sort_no, position", rs -> { label.put(key(rs.getString(1)), rs.getString(1)); tpl.put(key(rs.getString(1)), rs.getInt(2)); tplSalary.put(key(rs.getString(1)), rs.getBigDecimal(3)); });
        Map<Long, Map<String, Integer>> over = new HashMap<>();
        db.query("select church_id, position, seats from church_seat", rs -> {
            over.computeIfAbsent(rs.getLong(1), k -> new LinkedHashMap<>()).put(key(rs.getString(2)), rs.getInt(3)); label.putIfAbsent(key(rs.getString(2)), rs.getString(2)); });
        Map<Long, Map<String, Integer>> filled = new HashMap<>();
        Map<String, Integer> known = new TreeMap<>();
        db.query("select church_id, trim(position), count(*) from person where position is not null and trim(position) <> '' "
                + "and working_status not in ('CHURCH_MEMBER','RETIRED','VOLUNTEER','LEFT') group by church_id, trim(position)", rs -> {
            String name = rs.getString(2); int n = rs.getInt(3);
            filled.computeIfAbsent(rs.getLong(1), k -> new HashMap<>()).merge(key(name), n, Integer::sum);
            label.putIfAbsent(key(name), name); known.merge(name, n, Integer::sum);
        });
        List<ChurchRow> rows = new ArrayList<>();
        db.query("select id, name, sub_city from church order by name", rs -> {
            long id = rs.getLong(1);
            Map<String, Integer> need = new LinkedHashMap<>(tpl);
            need.putAll(over.getOrDefault(id, Map.of()));
            List<Seat> seats = new ArrayList<>();
            int req = 0, fil = 0, vac = 0;
            for (var e : need.entrySet()) {
                if (e.getValue() <= 0) continue;
                int have = filled.getOrDefault(id, Map.of()).getOrDefault(e.getKey(), 0);
                int v = Math.max(0, e.getValue() - have);
                seats.add(new Seat(label.get(e.getKey()), e.getValue(), Math.min(have, e.getValue()), v));
                req += e.getValue(); fil += Math.min(have, e.getValue()); vac += v;
            }
            rows.add(new ChurchRow(id, rs.getString(2), rs.getString(3), seats, req, fil, vac));
        });
        List<Seat> template = new ArrayList<>();
        tpl.forEach((k, v) -> template.add(new Seat(label.get(k), v, 0, 0, withSalary ? tplSalary.get(k) : null)));
        return new Overview(rows, template, new ArrayList<>(known.keySet()));
    }

    @Transactional

    private static boolean mayPriceSeats(Authentication a) {
        return a != null && a.getAuthorities().stream().anyMatch(x -> java.util.Set.of("ROLE_ADMIN", "ROLE_SERA_ASKIYAJIE", "ROLE_PAPAS").contains(x.getAuthority()));
    }

    public void saveTemplate(List<TemplateItem> items, Authentication a) {
        Set<String> seen = new HashSet<>();
        final boolean price = mayPriceSeats(a);
        Map<String, java.math.BigDecimal> kept = new HashMap<>();
        db.query("select position, salary from position_template", rs -> { kept.put(key(rs.getString(1)), rs.getBigDecimal(2)); });
        List<TemplateItem> clean = new ArrayList<>();
        for (TemplateItem i : items == null ? List.<TemplateItem>of() : items) {
            String p = i.position() == null ? "" : i.position().trim();
            if (p.isEmpty()) continue;
            if (p.length() > 120) throw bad("A position name is too long");
            if (i.seats() == null || i.seats() < 0 || i.seats() > 99) throw bad("Seats must be between 0 and 99");
            if (!seen.add(key(p))) throw bad("\"" + p + "\" is listed twice");
            if (i.salary() != null && (i.salary().signum() < 0 || i.salary().compareTo(new java.math.BigDecimal("100000000")) > 0)) throw bad("The salary is not valid");
            java.math.BigDecimal sal = price ? i.salary() : kept.get(key(p));
            if (price && sal == null) throw bad("Enter the salary for \"" + p + "\"");
            clean.add(new TemplateItem(p, i.seats(), sal));
        }
        db.update("delete from position_template");
        int n = 0;
        for (TemplateItem i : clean) db.update("insert into position_template(position, seats, sort_no, salary) values (?,?,?,?)", i.position(), i.seats(), n++, i.salary());
        audit.record(a.getName(), "SEATS_TEMPLATE", "Setting", null, clean.size() + " positions");
    }

    @Transactional
    public void saveChurch(Long churchId, List<ChurchItem> items, Authentication a) {
        Integer ok = db.queryForObject("select count(*) from church where id = ?", Integer.class, churchId);
        if (ok == null || ok == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Church not found");
        Set<String> seen = new HashSet<>();
        final boolean price = mayPriceSeats(a);
        Map<String, java.math.BigDecimal> kept = new HashMap<>();
        db.query("select position, salary from church_seat where church_id = ?", rs -> { kept.put(key(rs.getString(1)), rs.getBigDecimal(2)); }, churchId);
        List<Object[]> rows = new ArrayList<>();
        db.update("delete from church_seat where church_id = ?", churchId);
        for (ChurchItem i : items == null ? List.<ChurchItem>of() : items) {
            String p = i.position() == null ? "" : i.position().trim();
            if (p.isEmpty()) continue;
            if (p.length() > 120) throw bad("A position name is too long");
            if (i.seats() == null || i.seats() < 0 || i.seats() > 99) throw bad("Seats must be between 0 and 99");
            if (!seen.add(key(p))) throw bad("\"" + p + "\" is listed twice");
            if (i.salary() != null && (i.salary().signum() < 0 || i.salary().compareTo(new java.math.BigDecimal("100000000")) > 0)) throw bad("The salary is not valid");
            java.math.BigDecimal sal = price ? i.salary() : kept.get(key(p));
            if (price && sal == null) throw bad("Enter the salary for \"" + p + "\"");
            db.update("insert into church_seat(church_id, position, seats, salary) values (?,?,?,?)", churchId, p, i.seats(), sal);
        }
        audit.record(a.getName(), "SEATS_CHURCH", "Church", String.valueOf(churchId), seen.size() + " changes");
    }

    @Transactional(readOnly = true)
    public List<ChurchItem> churchItems(Long churchId, boolean withSalary) {
        return db.query("select position, seats, salary from church_seat where church_id = ? order by position", (rs, i) -> new ChurchItem(rs.getString(1), rs.getInt(2), withSalary ? rs.getBigDecimal(3) : null), churchId);
    }

    /** What the position pays at this church: the church's own figure, else the diocese-wide one; null when nobody has set it. */
    @Transactional(readOnly = true)
    public java.math.BigDecimal placeSalary(Long churchId, String position) {
        String k = key(position);
        if (k.isEmpty()) return null;
        var own = db.query("select salary from church_seat where church_id = ? and lower(trim(position)) = ?", (rs, i) -> rs.getBigDecimal(1), churchId, k);
        if (!own.isEmpty() && own.get(0) != null) return own.get(0);
        var all = db.query("select salary from position_template where lower(trim(position)) = ?", (rs, i) -> rs.getBigDecimal(1), k);
        return all.isEmpty() ? null : all.get(0);
    }

    /** OK when the place pays at least what the person earns now, LOWER when it pays less, UNKNOWN when either figure is missing. */
    public String salaryVerdict(java.math.BigDecimal current, Long churchId, String position) {
        java.math.BigDecimal there = placeSalary(churchId, position);
        if (current == null || there == null) return "UNKNOWN";
        return there.compareTo(current) >= 0 ? "OK" : "LOWER";
    }

    /** Open places for a position in other churches, with the salary check. Salaries themselves are never returned. */
    @Transactional(readOnly = true)
    public List<Match> matches(String position, Long exceptChurchId, java.math.BigDecimal currentSalary) {
        String k = key(position);
        List<Match> out = new ArrayList<>();
        if (k.isEmpty()) return out;
        for (ChurchRow c : overview(false).churches()) {
            if (c.churchId().equals(exceptChurchId)) continue;
            for (Seat s : c.seats()) if (key(s.position()).equals(k) && s.vacant() > 0)
                out.add(new Match(c.churchId(), c.church(), c.subCity(), s.vacant(), salaryVerdict(currentSalary, c.churchId(), s.position())));
        }
        out.sort(Comparator.comparingInt((Match m) -> "OK".equals(m.salary()) ? 0 : "UNKNOWN".equals(m.salary()) ? 1 : 2).thenComparing(Match::church));
        return out;
    }

    private static ResponseStatusException bad(String m) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, m); }
}
