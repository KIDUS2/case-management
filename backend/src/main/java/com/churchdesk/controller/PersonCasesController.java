package com.churchdesk.controller;

import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/** The cases one person is in (as the one who brought it, the one reported on, or called in), newest first. Shown while registering a case. */
@RestController
@RequestMapping("/api/persons")
@PreAuthorize("hasAnyRole('ADMIN','OFFICER','RECEPTION','SERA_ASKIYAJIE','PAPAS')")
public class PersonCasesController {
    private final JdbcTemplate jdbc;
    public PersonCasesController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @GetMapping("/{id}/cases")
    public List<Map<String, Object>> cases(@PathVariable Long id) {
        return jdbc.query("select c.id, c.code, c.status, c.kind, c.topic, c.created_at, p.party_role, "
                + "(select string_agg(i.category, ', ' order by i.sort_order) from case_issue i where i.case_id = c.id) as issues "
                + "from case_party p join church_case c on c.id = p.case_id where p.person_id = ? order by c.created_at desc, c.id desc limit 30",
                (rs, n) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", rs.getLong("id")); m.put("code", rs.getString("code")); m.put("status", rs.getString("status"));
                    m.put("kind", rs.getString("kind")); m.put("topic", rs.getString("topic")); m.put("role", rs.getString("party_role"));
                    m.put("issues", rs.getString("issues")); m.put("at", rs.getTimestamp("created_at").toInstant().toString());
                    return m;
                }, id);
    }
}
