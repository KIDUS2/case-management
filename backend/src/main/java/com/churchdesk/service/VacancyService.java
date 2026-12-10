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
    public record Seat(String position, int required, int filled, int vacant) {}
    public record ChurchRow(Long churchId, String church, String subCity, List<Seat> seats, int required, int filled, int vacant) {}
    public record Overview(List<ChurchRow> churches, List<Seat> template, List<String> knownPositions) {}
    public record TemplateItem(String position, Integer seats) {}
    public record ChurchItem(String position, Integer seats) {}

    private final JdbcTemplate db;
    private final AuditService audit;
    public VacancyService(JdbcTemplate db, AuditService audit) { this.db = db; this.audit = audit; }

    private static String key(String s) { return s == null ? "" : s.trim().toLowerCase(Locale.ROOT); }

    @Transactional(readOnly = true)
    public Overview overview() {
        Map<String, String> label = new LinkedHashMap<>();   // lower-case key -> name as written in the template
        Map<String, Integer> tpl = new LinkedHashMap<>();
        db.query("select position, seats from position_template order by sort_no, position", rs -> { label.put(key(rs.getString(1)), rs.getString(1)); tpl.put(key(rs.getString(1)), rs.getInt(2)); });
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
        tpl.forEach((k, v) -> template.add(new Seat(label.get(k), v, 0, 0)));
        return new Overview(rows, template, new ArrayList<>(known.keySet()));
    }

    @Transactional
    public void saveTemplate(List<TemplateItem> items, Authentication a) {
        Set<String> seen = new HashSet<>();
        List<TemplateItem> clean = new ArrayList<>();
        for (TemplateItem i : items == null ? List.<TemplateItem>of() : items) {
            String p = i.position() == null ? "" : i.position().trim();
            if (p.isEmpty()) continue;
            if (p.length() > 120) throw bad("A position name is too long");
            if (i.seats() == null || i.seats() < 0 || i.seats() > 99) throw bad("Seats must be between 0 and 99");
            if (!seen.add(key(p))) throw bad("\"" + p + "\" is listed twice");
            clean.add(new TemplateItem(p, i.seats()));
        }
        db.update("delete from position_template");
        int n = 0;
        for (TemplateItem i : clean) db.update("insert into position_template(position, seats, sort_no) values (?,?,?)", i.position(), i.seats(), n++);
        audit.record(a.getName(), "SEATS_TEMPLATE", "Setting", null, clean.size() + " positions");
    }

    @Transactional
    public void saveChurch(Long churchId, List<ChurchItem> items, Authentication a) {
        Integer ok = db.queryForObject("select count(*) from church where id = ?", Integer.class, churchId);
        if (ok == null || ok == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Church not found");
        Set<String> seen = new HashSet<>();
        db.update("delete from church_seat where church_id = ?", churchId);
        for (ChurchItem i : items == null ? List.<ChurchItem>of() : items) {
            String p = i.position() == null ? "" : i.position().trim();
            if (p.isEmpty()) continue;
            if (p.length() > 120) throw bad("A position name is too long");
            if (i.seats() == null || i.seats() < 0 || i.seats() > 99) throw bad("Seats must be between 0 and 99");
            if (!seen.add(key(p))) throw bad("\"" + p + "\" is listed twice");
            db.update("insert into church_seat(church_id, position, seats) values (?,?,?)", churchId, p, i.seats());
        }
        audit.record(a.getName(), "SEATS_CHURCH", "Church", String.valueOf(churchId), seen.size() + " changes");
    }

    @Transactional(readOnly = true)
    public List<ChurchItem> churchItems(Long churchId) {
        return db.query("select position, seats from church_seat where church_id = ? order by position", (rs, i) -> new ChurchItem(rs.getString(1), rs.getInt(2)), churchId);
    }

    private static ResponseStatusException bad(String m) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, m); }
}
