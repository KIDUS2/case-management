package com.churchdesk.service;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import com.churchdesk.enums.WorkingStatus;
import com.churchdesk.model.HrLetter;
import com.churchdesk.model.Person;
import com.churchdesk.repository.HrLetterRepository;
import com.churchdesk.repository.PersonRepository;
import com.churchdesk.util.Times;

/** Authenticated letters: issued once, frozen, printed with a code, and checkable later by anyone holding the code. */
@Service
public class LetterService {
    public static final List<String> KINDS = List.of("EMPLOYMENT", "SERVICE_RECORD", "GOOD_STANDING", "CORRECTION", "TRANSFER", "PROMOTION", "EXIT");
    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
    private static final SecureRandom RNG = new SecureRandom();

    public record Issue(Long personId, String kind, String addressee, String body, LocalDate validUntil) {}
    public record View(Long id, String code, Long personId, String kind, String addressee, String body, String personName, String employeeId, String churchName,
                       String position, LocalDate validUntil, String status, String issuedBy, Instant issuedAt, String revokedBy, Instant revokedAt, String revokeReason,
                       int checks, Instant lastChecked, Long requestId, Instant handedOverAt, String handedOverBy, String handedOverTo) {}
    /** What a stranger sees when checking a code. */
    public record Check(boolean found, String state, String kind, String personName, String churchWhenIssued, String positionWhenIssued, Instant issuedAt, LocalDate validUntil,
                        String nowServing, String nowPosition, String note) {}

    private final HrLetterRepository repo;
    private final PersonRepository persons;
    private final AuditService audit;

    public LetterService(HrLetterRepository repo, PersonRepository persons, AuditService audit) { this.repo = repo; this.persons = persons; this.audit = audit; }

    private String newCode() {
        for (int i = 0; i < 20; i++) {
            StringBuilder b = new StringBuilder();
            for (int k = 0; k < 12; k++) { if (k > 0 && k % 4 == 0) b.append('-'); b.append(ALPHABET.charAt(RNG.nextInt(ALPHABET.length()))); }
            if (!repo.existsByCode(b.toString())) return b.toString();
        }
        throw new IllegalStateException("Could not make a code");
    }

    private static View view(HrLetter l) {
        return new View(l.getId(), l.getCode(), l.getPersonId(), l.getKind(), l.getAddressee(), l.getBody(), l.getPersonName(), l.getEmployeeId(), l.getChurchName(), l.getPosition(),
                l.getValidUntil(), l.getStatus(), l.getIssuedBy(), l.getIssuedAt(), l.getRevokedBy(), l.getRevokedAt(), l.getRevokeReason(), l.getChecks(), l.getLastChecked(),
                l.getRequestId(), l.getHandedOverAt(), l.getHandedOverBy(), l.getHandedOverTo());
    }

    @Transactional
    public View issue(Issue in, Authentication a) {
        if (in.kind() == null || !KINDS.contains(in.kind())) throw bad("Choose the kind of letter");
        String body = in.body() == null ? "" : in.body().trim();
        if (body.length() < 10) throw bad("The letter has no text");
        if (body.length() > 4000) throw bad("The letter is too long");
        if (in.validUntil() != null && in.validUntil().isBefore(Times.today())) throw bad("The end date is already past");
        Person p = persons.findById(in.personId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Employee not found"));
        HrLetter l = new HrLetter();
        l.setCode(newCode()); l.setPersonId(p.getId()); l.setKind(in.kind());
        l.setAddressee(in.addressee() == null || in.addressee().isBlank() ? null : in.addressee().trim());
        l.setBody(body); l.setPersonName(p.getFullName()); l.setEmployeeId(p.getEmployeeId()); l.setChurchName(p.getChurch().getName()); l.setPosition(p.getPosition());
        l.setValidUntil(in.validUntil()); l.setIssuedBy(a.getName());
        repo.save(l);
        audit.record(a.getName(), "LETTER_ISSUED", "Person", String.valueOf(p.getId()), in.kind() + " letter " + l.getCode());
        return view(l);
    }


    /** The letter that goes with a decision (transfer, promotion, leaving). Made by the system when the request is approved. */
    @Transactional
    public HrLetter issueForRequest(Person p, String kind, String body, String churchName, String position, Long requestId, String by) {
        HrLetter l = new HrLetter();
        l.setCode(newCode()); l.setPersonId(p.getId()); l.setKind(kind); l.setBody(body);
        l.setPersonName(p.getFullName()); l.setEmployeeId(p.getEmployeeId()); l.setChurchName(churchName); l.setPosition(position);
        l.setIssuedBy(by); l.setRequestId(requestId);
        repo.save(l);
        audit.record(by, "LETTER_ISSUED", "Person", String.valueOf(p.getId()), kind + " letter " + l.getCode() + " (made by the decision)");
        return l;
    }

    @Transactional(readOnly = true)
    public java.util.Map<Long, HrLetter> byRequest(java.util.Collection<Long> requestIds) {
        java.util.Map<Long, HrLetter> m = new java.util.HashMap<>();
        if (requestIds.isEmpty()) return m;
        for (HrLetter l : repo.findByRequestIdIn(requestIds)) m.putIfAbsent(l.getRequestId(), l);
        return m;
    }

    @Transactional(readOnly = true)
    public List<View> waitingToBeGiven() { return repo.findByRequestIdIsNotNullAndHandedOverAtIsNullAndStatusOrderByIssuedAtAsc("ACTIVE").stream().map(LetterService::view).toList(); }

    @Transactional(readOnly = true)
    public long waitingCount() { return repo.countByRequestIdIsNotNullAndHandedOverAtIsNullAndStatus("ACTIVE"); }

    /** Records that the paper letter was given to the person (or the one who received it for them). */
    @Transactional
    public View handOver(Long id, String receivedBy, Authentication a) {
        HrLetter l = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Letter not found"));
        if (l.getHandedOverAt() != null) throw bad("This letter was already given");
        String who = receivedBy == null ? "" : receivedBy.trim();
        if (who.length() < 2) throw bad("Please write who received the letter");
        l.setHandedOverAt(Instant.now()); l.setHandedOverBy(a.getName()); l.setHandedOverTo(who.length() > 200 ? who.substring(0, 200) : who);
        audit.record(a.getName(), "LETTER_GIVEN", "Letter", l.getCode(), "received by " + l.getHandedOverTo());
        return view(l);
    }

    @Transactional(readOnly = true)
    public List<View> forPerson(Long personId) { return repo.findByPersonIdOrderByIssuedAtDesc(personId).stream().map(LetterService::view).toList(); }

    @Transactional(readOnly = true)
    public List<View> recent() { return repo.findTop200ByOrderByIssuedAtDesc().stream().map(LetterService::view).toList(); }

    @Transactional
    public View revoke(Long id, String reason, Authentication a) {
        HrLetter l = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Letter not found"));
        if (!"ACTIVE".equals(l.getStatus())) throw bad("This letter is already withdrawn");
        String why = reason == null ? "" : reason.trim();
        if (why.length() < 3) throw bad("Please write why the letter is withdrawn");
        l.setStatus("REVOKED"); l.setRevokedBy(a.getName()); l.setRevokedAt(Instant.now()); l.setRevokeReason(why.length() > 300 ? why.substring(0, 300) : why);
        audit.record(a.getName(), "LETTER_REVOKED", "Letter", l.getCode(), why);
        return view(l);
    }

    /** Public check. Shows only what the letter itself shows, plus whether the person still serves where the letter said. */
    @Transactional
    public Check check(String raw) {
        String code = raw == null ? "" : raw.trim().toUpperCase().replaceAll("[^A-Z0-9]", "");
        if (code.length() == 12) code = code.substring(0, 4) + "-" + code.substring(4, 8) + "-" + code.substring(8);
        HrLetter l = repo.findByCode(code).orElse(null);
        if (l == null) { audit.record("public", "LETTER_MISS", "Letter", code.length() > 14 ? code.substring(0, 14) : code, null); return new Check(false, "UNKNOWN", null, null, null, null, null, null, null, null, null); }
        l.setChecks(l.getChecks() + 1); l.setLastChecked(Instant.now());
        audit.record("public", "LETTER_CHECK", "Letter", l.getCode(), null);
        String state = "REVOKED".equals(l.getStatus()) ? "REVOKED" : l.getValidUntil() != null && l.getValidUntil().isBefore(Times.today()) ? "EXPIRED" : "VALID";
        Person p = persons.findById(l.getPersonId()).orElse(null);
        String nowChurch = null, nowPos = null, note = null;
        if (p != null) {
            if (WorkingStatus.LEFT.equals(p.getWorkingStatus())) note = "This person has left the service since the letter was issued.";
            else {
                nowChurch = p.getChurch().getName(); nowPos = p.getPosition();
                if (l.getChurchName() != null && !l.getChurchName().equals(nowChurch)) note = "This person now serves at a different church than the letter says.";
            }
        }
        return new Check(true, state, l.getKind(), l.getPersonName(), l.getChurchName(), l.getPosition(), l.getIssuedAt(), l.getValidUntil(), nowChurch, nowPos, note);
    }

    private static ResponseStatusException bad(String m) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, m); }
}
