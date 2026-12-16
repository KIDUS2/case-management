package com.churchdesk.service;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import com.churchdesk.util.Times;

/**
 * Optional (off until the administrator switches it on): an ID card is billed, paid by cash, mobile banking or bank transfer,
 * and the card can be issued only after the office has confirmed the payment and its transaction reference.
 */
@Service
public class IdCardPaymentService {
    private static final String K_ON = "idpay.enabled", K_SINCE = "idpay.since", K_TO = "idpay.payTo", K_FEE = "idpay.fee.";
    private static final List<String> KINDS = List.of("FIRST", "RENEWAL", "REPLACEMENT"), METHODS = List.of("CASH", "MOBILE_BANKING", "BANK_TRANSFER");

    public record Settings(boolean enabled, BigDecimal feeFirst, BigDecimal feeRenewal, BigDecimal feeReplacement, String payTo, boolean officerCovers) {}
    public record Bill(Long id, String code, Long personId, String personName, String employeeId, String kind, BigDecimal amount, String status, String method, String reference,
                       String payerName, LocalDate paidOn, String note, String rejectReason, String requestedBy, Instant requestedAt, String submittedBy, Instant submittedAt,
                       String confirmedBy, Instant confirmedAt, Instant issuedAt) {}
    public record PersonState(boolean enabled, boolean canPrint, Long readyBillId, String readyKind, List<Bill> bills) {}
    public record PayIn(String method, String reference, String payerName, LocalDate paidOn, String note) {}

    private static final String SELECT = "select b.id, b.code, b.person_id, p.full_name, p.employee_id, b.kind, b.amount, b.status, b.method, b.reference, b.payer_name, b.paid_on, b.note, b.reject_reason, "
            + "b.requested_by, b.requested_at, b.submitted_by, b.submitted_at, b.confirmed_by, b.confirmed_at, b.issued_at from id_card_bill b join person p on p.id = b.person_id ";

    private final JdbcTemplate jdbc;
    private final SettingService settings;
    private final AuditService audit;
    private final SecureRandom rnd = new SecureRandom();

    public IdCardPaymentService(JdbcTemplate jdbc, SettingService settings, AuditService audit) { this.jdbc = jdbc; this.settings = settings; this.audit = audit; }

    public Settings settings() {
        return new Settings("true".equals(settings.get(K_ON, "false")), fee("FIRST"), fee("RENEWAL"), fee("REPLACEMENT"), settings.get(K_TO, ""), "true".equals(settings.get("idpay.officerCovers", "false")));
    }
    private BigDecimal fee(String kind) {
        try { return new BigDecimal(settings.get(K_FEE + kind, "0").trim()).setScale(2, RoundingMode.HALF_UP); } catch (NumberFormatException e) { return BigDecimal.ZERO.setScale(2); }
    }

    @Transactional
    public Settings save(Settings in, Authentication a) {
        for (BigDecimal f : new BigDecimal[]{in.feeFirst(), in.feeRenewal(), in.feeReplacement()})
            if (f == null || f.signum() < 0 || f.compareTo(BigDecimal.valueOf(1_000_000)) > 0) throw bad("Write each fee as an amount of Birr (0 or more)");
        boolean was = settings().enabled();
        settings.put(K_ON, String.valueOf(in.enabled()));
        settings.put("idpay.officerCovers", String.valueOf(in.officerCovers()));
        if (in.enabled() && !was) settings.put(K_SINCE, Times.today().toString());   // cards issued before this day stay free to print again
        settings.put(K_FEE + "FIRST", in.feeFirst().toPlainString()); settings.put(K_FEE + "RENEWAL", in.feeRenewal().toPlainString()); settings.put(K_FEE + "REPLACEMENT", in.feeReplacement().toPlainString());
        String to = in.payTo() == null ? "" : in.payTo().trim();
        settings.put(K_TO, to.length() > 600 ? to.substring(0, 600) : to);
        audit.record(a.getName(), "IDPAY_SETTINGS", "Setting", null, "enabled=" + in.enabled() + ", officerCovers=" + in.officerCovers());
        return settings();
    }

    private void requireOn() { if (!settings().enabled()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "ID card payment is not switched on"); }

    private List<Bill> query(String where, Object... args) {
        return jdbc.query(SELECT + where, (rs, n) -> new Bill(rs.getLong(1), rs.getString(2), rs.getLong(3), rs.getString(4), rs.getString(5), rs.getString(6), rs.getBigDecimal(7), rs.getString(8),
                rs.getString(9), rs.getString(10), rs.getString(11), rs.getDate(12) == null ? null : rs.getDate(12).toLocalDate(), rs.getString(13), rs.getString(14), rs.getString(15), rs.getTimestamp(16).toInstant(),
                rs.getString(17), rs.getTimestamp(18) == null ? null : rs.getTimestamp(18).toInstant(), rs.getString(19), rs.getTimestamp(20) == null ? null : rs.getTimestamp(20).toInstant(),
                rs.getTimestamp(21) == null ? null : rs.getTimestamp(21).toInstant()), args);
    }

    @Transactional(readOnly = true)
    public List<Bill> queue(String status) {
        requireOn();
        if (status == null || status.isBlank() || "ALL".equals(status)) return query("order by b.requested_at desc limit 200");
        return query("where b.status = ? order by b.requested_at desc limit 200", status);
    }

    @Transactional(readOnly = true)
    public PersonState person(Long personId) {
        Settings s = settings();
        if (!s.enabled()) return new PersonState(false, true, null, null, List.of());
        List<Bill> bills = query("where b.person_id = ? order by b.requested_at desc", personId);
        Bill ready = bills.stream().filter(b -> "PAID".equals(b.status()) && b.issuedAt() == null).findFirst().orElse(null);
        boolean issued = bills.stream().anyMatch(b -> b.issuedAt() != null);
        boolean legacy = false;
        String since = settings.get(K_SINCE, "");
        if (!since.isEmpty()) {
            List<LocalDate> d = jdbc.query("select id_issued_on from person where id = ?", (rs, n) -> rs.getDate(1) == null ? null : rs.getDate(1).toLocalDate(), personId);
            legacy = !d.isEmpty() && d.get(0) != null && d.get(0).isBefore(LocalDate.parse(since)) && bills.isEmpty();
        }
        return new PersonState(true, issued || legacy || ready != null, ready == null ? null : ready.id(), ready == null ? null : ready.kind(), bills);
    }

    @Transactional
    public void request(Long personId, String kind, Authentication a) {
        requireOn();
        if (!KINDS.contains(kind)) throw bad("Choose what the card is for");
        if (jdbc.queryForObject("select count(*) from person where id = ? and employee_id is not null", Integer.class, personId) == 0) throw bad("This person has no employee ID");
        if (jdbc.queryForObject("select count(*) from id_card_bill where person_id = ? and status in ('PENDING','CHECKING')", Integer.class, personId) > 0) throw bad("There is already a bill waiting for payment or checking");
        if (jdbc.queryForObject("select count(*) from id_card_bill where person_id = ? and status = 'PAID' and issued_at is null", Integer.class, personId) > 0) throw bad("A paid bill is waiting. Issue the card first.");
        BigDecimal amount = fee(kind);
        String code = "BILL-" + String.format("%06d", rnd.nextInt(1_000_000));
        boolean free = amount.signum() == 0;
        jdbc.update("insert into id_card_bill (code, person_id, kind, amount, status, requested_by, confirmed_by, confirmed_at) values (?,?,?,?,?,?,?,?)", code, personId, kind, amount,
                free ? "PAID" : "PENDING", a.getName(), free ? a.getName() : null, free ? java.sql.Timestamp.from(Instant.now()) : null);
        audit.record(a.getName(), "IDCARD_BILL", "Person", String.valueOf(personId), kind + " · " + amount + (free ? " (no fee)" : ""));
    }

    /** Payment details are written down. Cash is received at the desk and counts at once; a mobile or bank payment waits for the office to check its reference. */
    @Transactional
    public void pay(Long billId, PayIn in, Authentication a) {
        requireOn();
        boolean officer = a.getAuthorities().stream().anyMatch(x -> x.getAuthority().equals("ROLE_OFFICER"));
        if (officer && !settings().officerCovers()) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the cashier takes payments. The administrator can allow officers to cover while the cashier is away.");
        Bill b = one(billId);
        if (!"PENDING".equals(b.status())) throw bad("This bill is not waiting for payment");
        if (in.method() == null || !METHODS.contains(in.method())) throw bad("Choose how it was paid");
        String ref = in.reference() == null ? "" : in.reference().trim();
        if (ref.length() < 3) throw bad("Write the receipt number or the transaction reference");
        if (ref.length() > 80) throw bad("The reference is too long");
        LocalDate on = in.paidOn() == null ? Times.today() : in.paidOn();
        if (on.isAfter(Times.today())) throw bad("The payment date cannot be in the future");
        if (jdbc.queryForObject("select count(*) from id_card_bill where upper(reference) = upper(?) and method = ? and status in ('CHECKING','PAID') and id <> ?", Integer.class, ref, in.method(), billId) > 0)
            throw bad("This reference was already used for another payment");
        // The cashier is the one who received the money (or saw the transfer), so the bill is paid at once and she gives the receipt.
        jdbc.update("update id_card_bill set method = ?, reference = ?, payer_name = ?, paid_on = ?, note = ?, reject_reason = null, status = 'PAID', submitted_by = ?, submitted_at = now(), confirmed_by = ?, confirmed_at = now() where id = ?",
                in.method(), ref, clip(in.payerName(), 120), java.sql.Date.valueOf(on), clip(in.note(), 300), a.getName(), a.getName(), billId);
        audit.record(a.getName(), "IDCARD_PAID_AT_CASHIER", "Bill", b.code(), in.method() + " · " + ref + (officer ? " (officer covering for the cashier)" : ""));
    }

    @Transactional
    public void confirm(Long billId, Authentication a, boolean admin) {
        requireOn();
        Bill b = one(billId);
        if (!"CHECKING".equals(b.status())) throw bad("This payment is not waiting to be checked");
        if (!admin && a.getName().equals(b.submittedBy())) throw bad("Someone else must confirm a payment you entered. Ask a colleague or the administrator.");
        jdbc.update("update id_card_bill set status = 'PAID', confirmed_by = ?, confirmed_at = now() where id = ?", a.getName(), billId);
        audit.record(a.getName(), "IDCARD_PAYMENT_CONFIRMED", "Bill", b.code(), b.reference());
    }

    /** The reference could not be found: the bill goes back to waiting for payment, with the reason, so it can be corrected. */
    @Transactional
    public void reject(Long billId, String reason, Authentication a) {
        requireOn();
        Bill b = one(billId);
        if (!"CHECKING".equals(b.status())) throw bad("This payment is not waiting to be checked");
        String why = reason == null ? "" : reason.trim();
        if (why.length() < 3) throw bad("Write why the payment is not accepted");
        jdbc.update("update id_card_bill set status = 'PENDING', reject_reason = ?, reference = null, method = null where id = ?", clip(why, 300), billId);
        audit.record(a.getName(), "IDCARD_PAYMENT_REJECTED", "Bill", b.code(), why);
    }

    @Transactional
    public void cancel(Long billId, Authentication a) {
        requireOn();
        Bill b = one(billId);
        if (jdbc.update("update id_card_bill set status = 'CANCELLED' where id = ? and status = 'PENDING'", billId) == 0) throw bad("Only a bill that is not paid yet can be cancelled");
        audit.record(a.getName(), "IDCARD_BILL_CANCELLED", "Bill", b.code(), null);
    }

    /** The card is issued against a paid bill. A renewal also gives the card five more years. Returns the kind. */
    @Transactional
    public String issue(Long billId, Authentication a) {
        requireOn();
        Bill b = one(billId);
        if (!"PAID".equals(b.status()) || b.issuedAt() != null) throw bad("This bill is not paid, or its card was already issued");
        jdbc.update("update id_card_bill set issued_at = now() where id = ?", billId);
        if ("RENEWAL".equals(b.kind()) || "FIRST".equals(b.kind()))
            jdbc.update("update person set id_issued_on = ?, id_expires_on = ? where id = ?", java.sql.Date.valueOf(Times.today()), java.sql.Date.valueOf(Times.today().plusYears(5)), b.personId());
        audit.record(a.getName(), "IDCARD_ISSUED", "Person", String.valueOf(b.personId()), b.kind() + " · " + b.code());
        return b.kind();
    }

    /** The old free "renew" button works only while payment is off; with payment on, a paid RENEWAL bill is issued instead. */
    public boolean renewalAllowed(Long personId) { return !settings().enabled(); }

    private Bill one(Long id) {
        List<Bill> l = query("where b.id = ?", id);
        if (l.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Bill not found");
        return l.get(0);
    }
    private static String clip(String s, int max) { if (s == null || s.isBlank()) return null; String t = s.trim(); return t.length() > max ? t.substring(0, max) : t; }
    private static ResponseStatusException bad(String m) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, m); }
}
