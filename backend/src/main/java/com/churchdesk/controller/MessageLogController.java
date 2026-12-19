package com.churchdesk.controller;

import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/** Every text message and email the system tried to send to a person: to whom, about which case, and whether it went. */
@RestController
@RequestMapping("/api/message-log")
@PreAuthorize("hasAnyRole('ADMIN','OFFICER','SERA_ASKIYAJIE','PAPAS','MSGLOG')")
public class MessageLogController {
    private final JdbcTemplate jdbc;
    public MessageLogController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @GetMapping
    public Map<String, Object> list(@RequestParam(required = false) String status, @RequestParam(required = false) String channel,
                                    @RequestParam(required = false) String q, @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "30") int size,
                                    org.springframework.security.core.Authentication auth) {
        size = Math.max(1, Math.min(size, 100)); page = Math.max(0, page);
        StringBuilder where = new StringBuilder(" where 1=1");
        // everyone else sees only the messages they sent themselves
        boolean senior = auth.getAuthorities().stream().anyMatch(a -> java.util.List.of("ROLE_ADMIN", "ROLE_OFFICER", "ROLE_SERA_ASKIYAJIE", "ROLE_PAPAS").contains(a.getAuthority()));
        List<Object> args = new ArrayList<>();
        if (!senior) { where.append(" and m.sent_by = ?"); args.add(auth.getName()); }
        if (status != null && status.matches("SENT|FAILED|LOGGED")) { where.append(" and m.status = ?"); args.add(status); }
        if (channel != null && channel.matches("SMS|EMAIL")) { where.append(" and m.channel = ?"); args.add(channel); }
        if (q != null && !q.isBlank()) {
            String like = "%" + q.trim().toLowerCase().replace("-", "") + "%";
            where.append(" and (lower(c.code) like ? or lower(m.phone) like ?)"); args.add(like); args.add(like);
        }
        String from = " from sms_message m left join church_case c on c.id = m.case_id" + where;
        Long total = jdbc.queryForObject("select count(*)" + from, Long.class, args.toArray());
        List<Object> a2 = new ArrayList<>(args); a2.add(size); a2.add(page * size);
        List<Map<String, Object>> items = jdbc.query("select m.id, m.case_id, c.code, m.channel, m.phone, m.body, m.status, m.error, m.created_at, m.sent_by" + from + " order by m.id desc limit ? offset ?",
                (rs, i) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", rs.getLong("id")); m.put("caseId", rs.getObject("case_id")); m.put("code", rs.getString("code"));
                    m.put("channel", rs.getString("channel")); m.put("to", rs.getString("phone")); m.put("text", rs.getString("body"));
                    m.put("status", rs.getString("status")); m.put("error", rs.getString("error")); m.put("at", rs.getTimestamp("created_at").toInstant().toString()); m.put("by", rs.getString("sent_by"));
                    return m;
                }, a2.toArray());
        Map<String, Long> summary = new LinkedHashMap<>(Map.of("SENT", 0L, "FAILED", 0L, "LOGGED", 0L));
        if (senior) jdbc.query("select status, count(*) n from sms_message where created_at > now() - interval '7 days' group by status", rs -> { summary.put(rs.getString(1), rs.getLong(2)); });
        else jdbc.query("select status, count(*) n from sms_message where created_at > now() - interval '7 days' and sent_by = ? group by status", rs -> { summary.put(rs.getString(1), rs.getLong(2)); }, auth.getName());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("items", items); out.put("total", total == null ? 0 : total); out.put("summary", summary);
        return out;
    }
}
