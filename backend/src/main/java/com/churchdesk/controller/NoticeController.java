package com.churchdesk.controller;

import java.time.LocalDate;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Notices and open positions on the public home page. Public Relations (and Sera Askiyajie, Papas, the administrator) post them. */
@RestController
public class NoticeController {
    private static final String POSTERS = "hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS','NOTICES')";
    private final JdbcTemplate jdbc;
    public NoticeController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public record NoticeRequest(String kind, String title, String body, String closesOn) {}

    private static Map<String, Object> row(java.sql.ResultSet rs) throws java.sql.SQLException {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", rs.getLong("id")); m.put("kind", rs.getString("kind")); m.put("title", rs.getString("title")); m.put("body", rs.getString("body"));
        java.sql.Date d = rs.getDate("closes_on"); m.put("closesOn", d == null ? null : d.toString());
        m.put("createdBy", rs.getString("created_by")); m.put("createdAt", rs.getTimestamp("created_at").toInstant().toString());
        return m;
    }

    /** Anyone can read what is still open. */
    @GetMapping("/api/public/notices")
    public List<Map<String, Object>> open() {
        return jdbc.query("select * from public_notice where closes_on is null or closes_on >= current_date order by created_at desc limit 20", (rs, i) -> {
            Map<String, Object> m = row(rs); m.remove("createdBy"); return m;
        });
    }

    @GetMapping("/api/notices") @PreAuthorize(POSTERS)
    public List<Map<String, Object>> all() {
        return jdbc.query("select * from public_notice order by created_at desc limit 200", (rs, i) -> row(rs));
    }

    private void check(NoticeRequest r) {
        if (r.title() == null || r.title().isBlank() || r.title().length() > 200) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please write a short title (up to 200 letters)");
        if (r.body() == null || r.body().isBlank() || r.body().length() > 5000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please write the notice text (up to 5000 letters)");
        if (r.kind() != null && !r.kind().matches("NOTICE|VACANCY")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown kind");
    }

    private LocalDate closes(NoticeRequest r) {
        if (r.closesOn() == null || r.closesOn().isBlank()) return null;
        try { return LocalDate.parse(r.closesOn()); } catch (Exception e) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The closing date is not valid"); }
    }

    @PostMapping("/api/notices") @PreAuthorize(POSTERS) @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(@RequestBody NoticeRequest r, Authentication auth) {
        check(r);
        long id = jdbc.queryForObject("insert into public_notice (kind, title, body, closes_on, created_by) values (?,?,?,?,?) returning id", Long.class,
                r.kind() == null ? "NOTICE" : r.kind(), r.title().trim(), r.body().trim(), closes(r), auth.getName());
        return jdbc.queryForObject("select * from public_notice where id = ?", (rs, i) -> row(rs), id);
    }

    @PutMapping("/api/notices/{id}") @PreAuthorize(POSTERS)
    public Map<String, Object> update(@PathVariable long id, @RequestBody NoticeRequest r) {
        check(r);
        int n = jdbc.update("update public_notice set kind = ?, title = ?, body = ?, closes_on = ? where id = ?", r.kind() == null ? "NOTICE" : r.kind(), r.title().trim(), r.body().trim(), closes(r), id);
        if (n == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Notice not found");
        return jdbc.queryForObject("select * from public_notice where id = ?", (rs, i) -> row(rs), id);
    }

    @DeleteMapping("/api/notices/{id}") @PreAuthorize(POSTERS) @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) { jdbc.update("delete from public_notice where id = ?", id); }

    public record TemplateRequest(String name, String title, String body) {}

    /** Ready-made words, shared by everyone who posts notices. */
    @GetMapping("/api/notices/templates") @PreAuthorize(POSTERS)
    public List<Map<String, Object>> templates() {
        return jdbc.query("select id, name, title, body from notice_template order by id", (rs, i) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", rs.getLong("id")); m.put("name", rs.getString("name")); m.put("title", rs.getString("title")); m.put("body", rs.getString("body"));
            return m;
        });
    }

    @PostMapping("/api/notices/templates") @PreAuthorize(POSTERS) @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> addTemplate(@RequestBody TemplateRequest r, Authentication auth) {
        if (r.name() == null || r.name().isBlank() || r.title() == null || r.title().isBlank() || r.body() == null || r.body().isBlank())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please give the template a name, a title and a text");
        if (r.name().length() > 80 || r.title().length() > 200 || r.body().length() > 5000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The template is too long");
        long id = jdbc.queryForObject("insert into notice_template (name, title, body, created_by) values (?,?,?,?) returning id", Long.class,
                r.name().trim(), r.title().trim(), r.body().trim(), auth.getName());
        return Map.of("id", id);
    }

    @DeleteMapping("/api/notices/templates/{id}") @PreAuthorize(POSTERS) @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTemplate(@PathVariable long id) { jdbc.update("delete from notice_template where id = ?", id); }
}
