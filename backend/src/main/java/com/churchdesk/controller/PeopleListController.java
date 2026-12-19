package com.churchdesk.controller;

import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/** Everyone who has been registered on a case (who brought it, who it is about, who was called in), with how many cases they are in. */
@RestController
@RequestMapping("/api/people")
@PreAuthorize("hasAnyRole('ADMIN','OFFICER','RECEPTION','SERA_ASKIYAJIE','PAPAS')")
public class PeopleListController {
    private final JdbcTemplate jdbc;
    public PeopleListController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @GetMapping
    public Map<String, Object> list(@RequestParam(defaultValue = "") String q, @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "30") int size) {
        int sz = Math.max(1, Math.min(100, size)), off = Math.max(0, page) * sz;
        String like = "%" + q.trim().toLowerCase(Locale.ROOT).replace("%", "").replace("_", "") + "%";
        String digits = q.replaceAll("[^0-9]", "");
        String where = " where (? = '%%' or lower(p.full_name) like ? or lower(c.name) like ? or lower(coalesce(p.employee_id,'')) like ? "
                + "or (? <> '' and regexp_replace(coalesce(p.phone,''), '[^0-9]', '', 'g') like '%' || ? || '%')) ";
        String from = " from person p join church c on c.id = p.church_id join (select person_id, count(distinct case_id) n, max(case_id) last_case from case_party group by person_id) k on k.person_id = p.id ";
        Object[] a = {like, like, like, like, digits, digits};
        Integer total = jdbc.queryForObject("select count(*)" + from + where, Integer.class, a);
        List<Object> args = new ArrayList<>(Arrays.asList(a)); args.add(sz); args.add(off);
        List<Map<String, Object>> items = jdbc.query("select p.id, p.title, p.full_name, p.phone, p.employee_id, p.working_status, c.name church, c.sub_city, k.n, k.last_case"
                + from + where + " order by k.last_case desc, p.id desc limit ? offset ?", (rs, i) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", rs.getLong("id")); m.put("title", rs.getString("title")); m.put("fullName", rs.getString("full_name"));
            m.put("phone", rs.getString("phone")); m.put("employeeId", rs.getString("employee_id")); m.put("workingStatus", rs.getString("working_status"));
            m.put("church", rs.getString("church")); m.put("subCity", rs.getString("sub_city")); m.put("cases", rs.getInt("n"));
            return m;
        }, args.toArray());
        return Map.of("total", total == null ? 0 : total, "items", items);
    }
}
