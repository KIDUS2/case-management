package com.churchdesk.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import com.churchdesk.dto.request.IssueFix;
import com.churchdesk.dto.request.PartyFix;
import com.churchdesk.dto.response.CaseDetail;
import com.churchdesk.enums.CaseStatus;
import com.churchdesk.enums.EventType;
import com.churchdesk.enums.IssueStatus;
import com.churchdesk.enums.Role;
import com.churchdesk.model.AppUser;
import com.churchdesk.model.CaseEvent;
import com.churchdesk.model.CaseIssue;
import com.churchdesk.model.CaseParty;
import com.churchdesk.model.Church;
import com.churchdesk.model.ChurchCase;
import com.churchdesk.model.Person;
import com.churchdesk.repository.CaseEventRepository;
import com.churchdesk.repository.ChurchCaseRepository;
import com.churchdesk.repository.ChurchRepository;
import com.churchdesk.repository.PersonRepository;
import com.churchdesk.util.EmployeeIds;

/**
 * Lets the desk fix mistakes in what was typed. The administrator can correct anything at any time; officers and
 * reception can correct until the case (or the issue) is finished. Every change is written to the case history with
 * the old and the new value, so nothing is changed silently.
 */
@Service
public class CorrectionService {
    private final ChurchCaseRepository cases;
    private final PersonRepository persons;
    private final ChurchRepository churches;
    private final CaseEventRepository events;
    private final OptionService options;
    private final WeightService weights;
    private final AccessService access;
    private final AuditService audit;
    private final CaseService caseService;

    public CorrectionService(ChurchCaseRepository cases, PersonRepository persons, ChurchRepository churches, CaseEventRepository events,
                             OptionService options, WeightService weights, AccessService access, AuditService audit, CaseService caseService) {
        this.cases = cases; this.persons = persons; this.churches = churches; this.events = events;
        this.options = options; this.weights = weights; this.access = access; this.audit = audit; this.caseService = caseService;
    }

    @Transactional
    public CaseDetail correctPerson(Long caseId, Long personId, PartyFix in, AppUser actor) {
        ChurchCase c = cases.findById(caseId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Case not found"));
        access.assertCanView(c, actor);
        if (c.getStatus() == CaseStatus.RESOLVED && !actor.getRole().hasFullAccess())
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This case is finished. Only the administrator can correct it now.");
        CaseParty party = c.getParties().stream().filter(p -> p.getPerson().getId().equals(personId)).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "That person is not in this case"));
        Person p = party.getPerson();
        List<String> changes = new ArrayList<>();

        String name = in.fullName().trim();
        if (change(changes, "name", p.getFullName(), name)) {
            p.setFullName(name); p.setFirstName(null); p.setLastName(null); p.splitFullName();
        }
        Church church = churches.findById(in.churchId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please choose a church from the list"));
        if (change(changes, "church", p.getChurch().getName(), church.getName())) p.setChurch(church);
        if (in.workingStatus() != null && !in.workingStatus().isBlank()) {
            String ws = options.requireWorkingStatus(in.workingStatus());
            if (change(changes, "working status", p.getWorkingStatus(), ws)) p.setWorkingStatus(ws);
        }
        String phone = blank(in.phone());
        if (phone == null && !p.isPhoneExempt())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter a phone number. Only the administrator can allow a person without one.");
        if (change(changes, "phone", p.getPhone(), phone)) p.setPhone(phone);
        String email = blank(in.email());
        if (change(changes, "email", p.getEmail(), email)) p.setEmail(email);
        if (in.extraPhones() != null) {
            List<String> extra = in.extraPhones().stream().map(String::trim).filter(x -> !x.isEmpty()).toList();
            if (change(changes, "other phones", String.join(", ", p.getExtraPhoneList()), String.join(", ", extra))) p.setExtraPhoneList(extra);
        }
        if (in.messageLang() != null && !in.messageLang().isBlank()
                && change(changes, "message language", p.getMessageLang() == null ? "default" : p.getMessageLang(), in.messageLang())) p.setMessageLang(in.messageLang());
        String typed = blank(in.employeeId());
        if (typed != null) {
            String n = EmployeeIds.normalize(typed);
            if (EmployeeIds.looksLikeId(n)) {
                if (!EmployeeIds.isValid(n)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This ID number is not valid. Please check the digits.");
                var other = persons.findFirstByEmployeeIdIgnoreCase(n);
                if (other.isPresent() && !other.get().getId().equals(p.getId()))
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Another person already has this Employee ID.");
                if (change(changes, "Employee ID", p.getEmployeeId(), n)) p.setEmployeeId(n);
            } else if (change(changes, "church's own number", null, typed)) p.setChurchRef(typed);
        }
        String sebeka = blank(in.sebekaGubayeNo());
        if (sebeka != null && change(changes, "Sebeka Gubaye number", p.getSebekaGubayeNo(), sebeka)) p.setSebekaGubayeNo(sebeka);
        String involvement = blank(in.involvement());
        if (change(changes, "role in the case", party.getInvolvement(), involvement)) party.setInvolvement(involvement);

        if (!changes.isEmpty()) {
            persons.save(p);
            record(c, null, "Corrected details of " + name + ": " + String.join("; ", changes), actor);
        }
        return caseService.get(caseId, actor);
    }

    @Transactional
    public CaseDetail correctIssue(Long caseId, Long issueId, IssueFix in, AppUser actor) {
        ChurchCase c = cases.findById(caseId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Case not found"));
        access.assertCanView(c, actor);
        CaseIssue i = c.getIssues().stream().filter(x -> x.getId().equals(issueId)).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Issue not found"));
        if (i.getStatus() == IssueStatus.RESOLVED && !actor.getRole().hasFullAccess())
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This issue is finished. Only the administrator can correct it now.");
        String category = options.requireIssueType(in.category());
        String description = blank(in.description());
        if (!"UNCLEAR".equals(category) && description == null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please describe the issue, or mark it “Not clear yet”");
        List<String> changes = new ArrayList<>();
        if (change(changes, "type", options.issueTypeLabel(i.getCategory()), options.issueTypeLabel(category))) {
            i.setCategory(category);
            i.setWeight(weights.forCategory(category)); // a new type brings that type's weight (the administrator can still override it)
        }
        if (change(changes, "description", i.getDescription(), description)) i.setDescription(description);
        if (!changes.isEmpty()) {
            cases.save(c);
            record(c, i.getId(), "Corrected issue: " + String.join("; ", changes), actor);
        }
        return caseService.get(caseId, actor);
    }

    private void record(ChurchCase c, Long issueId, String message, AppUser actor) {
        String m = message.length() > 1900 ? message.substring(0, 1900) + "…" : message;
        events.save(new CaseEvent(c.getId(), issueId, EventType.NOTE, m, actor.getUsername()));
        audit.record(actor.getUsername(), "CASE_CORRECTED", "CASE", c.getCode(), m);
    }

    /** Adds "label: old → new" when the value really changed; returns whether it did. */
    private static boolean change(List<String> out, String label, String before, String after) {
        String a = before == null ? "" : before.trim(), b = after == null ? "" : after.trim();
        if (Objects.equals(a, b)) return false;
        out.add(label + ": " + (a.isEmpty() ? "(empty)" : a) + " → " + (b.isEmpty() ? "(empty)" : b));
        return true;
    }

    private static String blank(String s) { return s == null || s.isBlank() ? null : s.trim(); }
}
