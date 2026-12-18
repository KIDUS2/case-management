package com.churchdesk.service;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;

/** Who a message goes to when the office does not type the numbers: the serving employees of one church, of one sub-city, of the whole diocese, or chosen people.
 *  The phone numbers and addresses are read here on the server; they are never sent to the browser. */
@Service
public class AudienceService {
    public static final int PAGE = SmsService.BULK_MAX;
    private static final String STAFF = "p.working_status not in ('CHURCH_MEMBER','RETIRED','VOLUNTEER','LEFT')";

    public record Spec(String kind, Long churchId, String subCity, List<Long> personIds) {}
    public record Count(long total, long withPhone, long withEmail, int pages) {}
    public record Person(Long id, String name, String church) {}
    public record PageResult(SmsService.BulkResult result, long total, int pages, int page) {}

    private final JdbcTemplate db;
    private final SmsService sms;
    public AudienceService(JdbcTemplate db, SmsService sms) { this.db = db; this.sms = sms; }

    private static ResponseStatusException bad(String m) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, m); }

    /** The where-clause and its arguments for the chosen audience. */
    private String where(Spec s, List<Object> args) {
        String k = s.kind() == null ? "" : s.kind();
        switch (k) {
            case "CHURCH":
                if (s.churchId() == null) throw bad("Choose the church");
                args.add(s.churchId()); return " and p.church_id = ?";
            case "SUBCITY":
                if (s.subCity() == null || s.subCity().isBlank()) throw bad("Choose the sub-city");
                args.add(s.subCity().trim()); return " and lower(c.sub_city) = lower(?)";
            case "ALL":
                return "";
            case "PEOPLE": {
                List<Long> ids = s.personIds() == null ? List.of() : s.personIds().stream().filter(Objects::nonNull).distinct().limit(2000).toList();
                if (ids.isEmpty()) throw bad("Choose at least one employee");
                args.addAll(ids);
                return " and p.id in (" + String.join(",", Collections.nCopies(ids.size(), "?")) + ")";
            }
            default: throw bad("Choose who gets the message");
        }
    }

    private static String contact(String channel) {
        return "EMAIL".equals(channel) ? " and p.email is not null and trim(p.email) <> ''" : " and p.phone is not null and trim(p.phone) <> ''";
    }

    @Transactional(readOnly = true)
    public Count count(Spec s) {
        List<Object> args = new ArrayList<>();
        String w = where(s, args);
        String base = "from person p join church c on c.id = p.church_id where " + STAFF + w;
        Long total = db.queryForObject("select count(*) " + base, Long.class, args.toArray());
        Long ph = db.queryForObject("select count(*) " + base + contact("SMS"), Long.class, args.toArray());
        Long em = db.queryForObject("select count(*) " + base + contact("EMAIL"), Long.class, args.toArray());
        long wp = ph == null ? 0 : ph;
        return new Count(total == null ? 0 : total, wp, em == null ? 0 : em, (int) Math.ceil(Math.max(wp, em == null ? 0 : em) / (double) PAGE));
    }

    /** Sends one page (100 people) of the audience. The browser calls this page after page, so no single request runs long. */
    @Transactional
    public PageResult sendPage(Spec s, String channel, String subject, String text, int page, String actor) {
        boolean mail = "EMAIL".equals(channel);
        if (text == null || text.trim().isEmpty()) throw bad("Please write the message");
        List<Object> args = new ArrayList<>();
        String w = where(s, args);
        String base = "from person p join church c on c.id = p.church_id where " + STAFF + w + contact(mail ? "EMAIL" : "SMS");
        Long total = db.queryForObject("select count(*) " + base, Long.class, args.toArray());
        long all = total == null ? 0 : total;
        if (all == 0) throw bad(mail ? "Nobody in this group has an email address" : "Nobody in this group has a phone number");
        List<Object> a2 = new ArrayList<>(args);
        a2.add(PAGE); a2.add(Math.max(0, page) * PAGE);
        List<String[]> rows = db.query("select p.full_name, " + (mail ? "p.email" : "p.phone") + " " + base + " order by p.id limit ? offset ?",
                (rs, i) -> new String[]{rs.getString(1), rs.getString(2)}, a2.toArray());
        int pages = (int) Math.ceil(all / (double) PAGE);
        SmsService.BulkResult r;
        if (mail) {
            List<SmsService.EmailEach> items = new ArrayList<>();
            for (String[] x : rows) items.add(new SmsService.EmailEach(x[1].trim(), text.replace("{name}", x[0])));
            r = sms.sendEmails(subject, items, actor);
        } else {
            List<SmsService.Each> items = new ArrayList<>();
            for (String[] x : rows) items.add(new SmsService.Each(x[1].trim(), text.replace("{name}", x[0])));
            r = sms.sendEach(items, actor);
        }
        return new PageResult(r, all, pages, page);
    }

    /** Find employees by name to choose them one by one. Names only, never phone numbers. */
    @Transactional(readOnly = true)
    public List<Person> people(String q) {
        String t = q == null ? "" : q.trim();
        if (t.length() < 2) return List.of();
        return db.query("select p.id, p.full_name, c.name from person p join church c on c.id = p.church_id where " + STAFF
                + " and (lower(p.full_name) like ? or p.employee_id like ?) order by p.full_name limit 20",
                (rs, i) -> new Person(rs.getLong(1), rs.getString(2), rs.getString(3)), "%" + t.toLowerCase() + "%", t + "%");
    }
}
