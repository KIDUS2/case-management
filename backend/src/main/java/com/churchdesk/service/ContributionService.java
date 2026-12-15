package com.churchdesk.service;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.*;
import com.churchdesk.model.AppUser;

/**
 * Optional feature, off until the administrator switches it on: churches record what they earn, a share (default 20%) is due to the diocese,
 * and it is paid either straight to the diocese or through the sub-city. The office confirms what has arrived.
 */
@Service
public class ContributionService {
    private static final String K_ON = "contribution.enabled", K_PCT = "contribution.percent", K_ROUTE = "contribution.route";

    public record Settings(boolean enabled, BigDecimal percent, String route) {}
    public record Row(Long churchId, String church, String subCity, BigDecimal income, BigDecimal due, BigDecimal paid, BigDecimal confirmed, BigDecimal balance) {}
    public record Summary(Settings settings, String period, List<Row> rows, BigDecimal income, BigDecimal due, BigDecimal paid, BigDecimal confirmed) {}
    public record Entry(String type, Long id, String period, BigDecimal amount, String text, String status, String by, Instant at, String paidTo, String confirmedBy) {}
    public record IncomeIn(Long churchId, String period, BigDecimal amount, String source, String note) {}
    public record PaymentIn(Long churchId, String period, BigDecimal amount, String reference, String note) {}

    private final JdbcTemplate jdbc;
    private final SettingService settings;
    private final AuditService audit;

    public ContributionService(JdbcTemplate jdbc, SettingService settings, AuditService audit) { this.jdbc = jdbc; this.settings = settings; this.audit = audit; }

    public Settings settings() {
        BigDecimal pct;
        try { pct = new BigDecimal(settings.get(K_PCT, "20").trim()); } catch (NumberFormatException e) { pct = BigDecimal.valueOf(20); }
        String route = "VIA_SUBCITY".equals(settings.get(K_ROUTE, "DIRECT")) ? "VIA_SUBCITY" : "DIRECT";
        return new Settings("true".equals(settings.get(K_ON, "false")), pct, route);
    }

    @Transactional
    public Settings save(Settings in, Authentication a) {
        BigDecimal pct = in.percent() == null ? BigDecimal.valueOf(20) : in.percent();
        if (pct.compareTo(BigDecimal.ZERO) < 0 || pct.compareTo(BigDecimal.valueOf(100)) > 0) throw bad("The share must be between 0 and 100 percent");
        settings.put(K_ON, String.valueOf(in.enabled()));
        settings.put(K_PCT, pct.stripTrailingZeros().toPlainString());
        settings.put(K_ROUTE, "VIA_SUBCITY".equals(in.route()) ? "VIA_SUBCITY" : "DIRECT");
        audit.record(a.getName(), "CONTRIBUTION_SETTINGS", "Setting", null, "enabled=" + in.enabled() + ", percent=" + pct + ", route=" + in.route());
        return settings();
    }

    private void requireOn() { if (!settings().enabled()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Church contributions are not switched on"); }

    private static String period(String p) {
        if (p == null || !p.matches("\\d{4}-(0[1-9]|1[0-2])")) throw bad("Choose the month (for example 2026-12)");
        return p;
    }

    /** A sub-city account works only with the churches of its own sub-city. */
    private void checkChurch(Long churchId, AppUser me) {
        List<String> r = churchId == null ? List.of() : jdbc.queryForList("select coalesce(sub_city, '') from church where id = ?", String.class, churchId);
        if (r.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Church not found");
        if ("SUBCITY".equals(me.getRole().name()) && (me.getSubCity() == null || !me.getSubCity().equals(r.get(0))))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only work with the churches of your own sub-city");
    }

    @Transactional(readOnly = true)
    public Summary summary(String period, AppUser me) {
        requireOn();
        Settings s = settings();
        String p = period == null ? "" : period.trim();
        if (!p.matches("\\d{4}(-(0[1-9]|1[0-2]))?")) throw bad("Choose a year or a month");
        boolean sub = "SUBCITY".equals(me.getRole().name());
        List<Object> args = new ArrayList<>(List.of(p + "%", p + "%", p + "%"));
        String sql = "select c.id, c.name, c.sub_city, "
                + "coalesce((select sum(amount) from church_income i where i.church_id = c.id and i.period like ?), 0), "
                + "coalesce((select sum(amount) from church_contribution x where x.church_id = c.id and x.period like ?), 0), "
                + "coalesce((select sum(amount) from church_contribution x where x.church_id = c.id and x.period like ? and x.status = 'CONFIRMED'), 0) "
                + "from church c" + (sub ? " where c.sub_city = ?" : "") + " order by c.name";
        if (sub) args.add(me.getSubCity() == null ? "" : me.getSubCity());
        List<Row> rows = jdbc.query(sql, (rs, n) -> {
            BigDecimal income = rs.getBigDecimal(4), paid = rs.getBigDecimal(5), conf = rs.getBigDecimal(6);
            BigDecimal due = income.multiply(s.percent()).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
            return new Row(rs.getLong(1), rs.getString(2), rs.getString(3), income, due, paid, conf, due.subtract(paid));
        }, args.toArray());
        BigDecimal i = BigDecimal.ZERO, d = BigDecimal.ZERO, pd = BigDecimal.ZERO, cf = BigDecimal.ZERO;
        for (Row r : rows) { i = i.add(r.income()); d = d.add(r.due()); pd = pd.add(r.paid()); cf = cf.add(r.confirmed()); }
        return new Summary(s, p, rows, i, d, pd, cf);
    }

    @Transactional(readOnly = true)
    public List<Entry> ledger(Long churchId, String period, AppUser me) {
        requireOn(); checkChurch(churchId, me);
        String p = (period == null ? "" : period.trim()) + "%";
        List<Entry> out = new ArrayList<>();
        out.addAll(jdbc.query("select id, period, amount, source, note, recorded_by, recorded_at from church_income where church_id = ? and period like ?",
                (rs, n) -> new Entry("INCOME", rs.getLong(1), rs.getString(2), rs.getBigDecimal(3), join(rs.getString(4), rs.getString(5)), null, rs.getString(6), rs.getTimestamp(7).toInstant(), null, null), churchId, p));
        out.addAll(jdbc.query("select id, period, amount, reference, note, status, recorded_by, recorded_at, paid_to, confirmed_by from church_contribution where church_id = ? and period like ?",
                (rs, n) -> new Entry("PAYMENT", rs.getLong(1), rs.getString(2), rs.getBigDecimal(3), join(rs.getString(4), rs.getString(5)), rs.getString(6), rs.getString(7), rs.getTimestamp(8).toInstant(), rs.getString(9), rs.getString(10)), churchId, p));
        out.sort(Comparator.comparing(Entry::at).reversed());
        return out;
    }

    private static String join(String a, String b) { return ((a == null ? "" : a) + (a != null && b != null ? " · " : "") + (b == null ? "" : b)).trim(); }

    @Transactional
    public void addIncome(IncomeIn in, AppUser me) {
        requireOn(); checkChurch(in.churchId(), me);
        if (in.amount() == null || in.amount().signum() <= 0) throw bad("Write the amount");
        jdbc.update("insert into church_income (church_id, period, amount, source, note, recorded_by) values (?,?,?,?,?,?)",
                in.churchId(), period(in.period()), in.amount().setScale(2, RoundingMode.HALF_UP), clip(in.source(), 120), clip(in.note(), 300), me.getUsername());
        audit.record(me.getUsername(), "INCOME_RECORDED", "Church", String.valueOf(in.churchId()), in.period() + " · " + in.amount());
    }

    @Transactional
    public void deleteIncome(Long id, AppUser me) {
        requireOn();
        int n = jdbc.update("delete from church_income where id = ?", id);
        if (n == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Entry not found");
        audit.record(me.getUsername(), "INCOME_DELETED", "Income", String.valueOf(id), null);
    }

    @Transactional
    public void addPayment(PaymentIn in, AppUser me) {
        requireOn(); checkChurch(in.churchId(), me);
        if (in.amount() == null || in.amount().signum() <= 0) throw bad("Write the amount sent");
        String to = "VIA_SUBCITY".equals(settings().route()) ? "SUBCITY" : "DIOCESE";
        jdbc.update("insert into church_contribution (church_id, period, amount, paid_to, reference, note, recorded_by) values (?,?,?,?,?,?,?)",
                in.churchId(), period(in.period()), in.amount().setScale(2, RoundingMode.HALF_UP), to, clip(in.reference(), 120), clip(in.note(), 300), me.getUsername());
        audit.record(me.getUsername(), "CONTRIBUTION_SENT", "Church", String.valueOf(in.churchId()), in.period() + " · " + in.amount() + " → " + to);
    }

    /** The sub-city says the money reached it. */
    @Transactional
    public void received(Long id, AppUser me) {
        requireOn();
        Long church = churchOf(id);
        checkChurch(church, me);
        int n = jdbc.update("update church_contribution set status = 'AT_SUBCITY', subcity_by = ?, subcity_at = now() where id = ? and status = 'SENT' and paid_to = 'SUBCITY'", me.getUsername(), id);
        if (n == 0) throw bad("This payment is not waiting for the sub-city");
        audit.record(me.getUsername(), "CONTRIBUTION_AT_SUBCITY", "Contribution", String.valueOf(id), null);
    }

    /** The diocese says the money reached it (directly, or forwarded by the sub-city). */
    @Transactional
    public void confirm(Long id, AppUser me) {
        requireOn();
        churchOf(id);
        int n = jdbc.update("update church_contribution set status = 'CONFIRMED', confirmed_by = ?, confirmed_at = now() where id = ? and ((paid_to = 'DIOCESE' and status = 'SENT') or (paid_to = 'SUBCITY' and status = 'AT_SUBCITY'))", me.getUsername(), id);
        if (n == 0) throw bad("This payment cannot be confirmed yet. If it went through the sub-city, the sub-city must say it received it first.");
        audit.record(me.getUsername(), "CONTRIBUTION_CONFIRMED", "Contribution", String.valueOf(id), null);
    }

    private Long churchOf(Long id) {
        List<Long> r = jdbc.queryForList("select church_id from church_contribution where id = ?", Long.class, id);
        if (r.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found");
        return r.get(0);
    }

    private static String clip(String s, int max) { if (s == null || s.isBlank()) return null; String t = s.trim(); return t.length() > max ? t.substring(0, max) : t; }
    private static ResponseStatusException bad(String m) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, m); }
}
