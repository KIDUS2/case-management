package com.churchdesk.controller;

import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;
import com.churchdesk.dto.common.PageDto;
import com.churchdesk.dto.request.EmployeeRequest;
import com.churchdesk.dto.response.CaseIssueLine;
import com.churchdesk.dto.response.EmployeeDto;
import com.churchdesk.dto.response.ImportResult;
import com.churchdesk.dto.response.PersonCase;
import com.churchdesk.dto.response.PersonCases;
import com.churchdesk.enums.CaseStatus;
import com.churchdesk.enums.IssueStatus;
import com.churchdesk.enums.PartyRole;
import com.churchdesk.enums.WorkingStatus;
import com.churchdesk.model.CaseParty;
import com.churchdesk.model.Church;
import com.churchdesk.model.ChurchCase;
import com.churchdesk.model.EmployeePosting;
import com.churchdesk.model.Person;
import com.churchdesk.repository.CasePartyRepository;
import com.churchdesk.repository.ChurchRepository;
import com.churchdesk.repository.EmployeeFileRepository;
import com.churchdesk.repository.EmployeePostingRepository;
import com.churchdesk.repository.PersonRepository;
import com.churchdesk.security.CurrentUser;
import com.churchdesk.service.AccessService;
import com.churchdesk.service.OptionService;
import com.churchdesk.util.EmployeeIds;
import com.churchdesk.util.Times;

/** The employee directory: identity, spiritual details, ID card dates and the employee's file. The same people appear in cases. */
@RestController
@RequestMapping("/api/employees")
public class EmployeeController {
    private static final String READ = "hasAnyRole('ADMIN','HR','SERA_ASKIYAJIE','PAPAS')";
    private static final String WRITE = "hasAnyRole('ADMIN','HR')";

    private final PersonRepository persons;
    private final ChurchRepository churches;
    private final CasePartyRepository partyRepo;
    private final EmployeeFileRepository docs;
    private final EmployeePostingRepository postings;
    private final com.churchdesk.security.CurrentUser current;
    private final AccessService access;
    private final com.churchdesk.service.OptionService options;
    private final com.churchdesk.service.IdCardPaymentService idPay;

    public EmployeeController(PersonRepository persons, ChurchRepository churches, CasePartyRepository partyRepo, EmployeeFileRepository docs, EmployeePostingRepository postings,
                              com.churchdesk.security.CurrentUser current, AccessService access, com.churchdesk.service.OptionService options, com.churchdesk.service.IdCardPaymentService idPay) {
        this.current = current; this.access = access; this.options = options; this.idPay = idPay; this.postings = postings; this.persons = persons; this.churches = churches; this.partyRepo = partyRepo; this.docs = docs;
    }

    @GetMapping @PreAuthorize(READ) @Transactional(readOnly = true)
    public PageDto<EmployeeDto> list(@RequestParam(required = false) String q, @RequestParam(required = false) Long churchId,
                                     @RequestParam(defaultValue = "false") boolean everyone,
                                     @RequestParam(required = false) Integer ageMin, @RequestParam(required = false) Integer ageMax,
                                     @RequestParam(defaultValue = "") String subCity, @RequestParam(defaultValue = "") String status,
                                     @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        String term = q == null ? "" : q.trim();
        if (term.matches("[0-9 \\-]+")) term = term.replaceAll("[ \\-]", ""); // an ID typed as 1234 5678 9012
        String like = "%" + term.toLowerCase() + "%";
        boolean byAge = ageMin != null || ageMax != null;
        LocalDate today = Times.today();
        LocalDate bornTo = ageMin == null ? LocalDate.of(2999, 12, 31) : today.minusYears(Math.max(0, ageMin));
        LocalDate bornFrom = ageMax == null ? LocalDate.of(1800, 1, 1) : today.minusYears(Math.max(0, ageMax) + 1L).plusDays(1);
        Page<Person> r = persons.directory(like, churchId, everyone, subCity.trim(), byAge, bornFrom, bornTo, status.trim(), PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 100), Sort.by("fullName")));
        return new PageDto<>(r.getContent().stream().map(this::dto).toList(), r.getTotalElements(), r.getNumber(), r.getSize());
    }

    @GetMapping("/{id}") @PreAuthorize(READ) @Transactional(readOnly = true)
    public EmployeeDto get(@PathVariable Long id) { return dto(find(id)); }

    /** Open a profile from the number on the card (or the QR code on it). */
    @GetMapping("/by-id/{employeeId}") @PreAuthorize(READ) @Transactional(readOnly = true)
    public EmployeeDto byId(@PathVariable String employeeId) {
        if (EmployeeIds.looksLikeId(employeeId) && !EmployeeIds.isValid(employeeId))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This ID number is not valid. Please check the digits.");
        return persons.findFirstByEmployeeIdIgnoreCase(EmployeeIds.normalize(employeeId)).map(this::dto)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No employee has this ID"));
    }

    @PostMapping @ResponseStatus(HttpStatus.CREATED) @PreAuthorize(WRITE) @Transactional
    public EmployeeDto create(@Valid @RequestBody EmployeeRequest r, org.springframework.security.core.Authentication auth) {
        Person p = new Person();
        apply(p, r, true, isAdmin(auth));
        persons.findFirstByFullNameIgnoreCaseAndMotherNameIgnoreCase(p.getFullName(), p.getMotherName()).ifPresent(o -> {
            throw new ResponseStatusException(HttpStatus.CONFLICT, p.getFullName() + " (mother: " + p.getMotherName() + ") is already registered, ID "
                    + (o.getEmployeeId() == null ? "-" : o.getEmployeeId()));
        });
        Person saved = persons.save(p);
        recordPosting(saved, null, null);
        return dto(saved);
    }

    /** The ID number never changes after it is created. */
    @PutMapping("/{id}") @PreAuthorize(WRITE) @Transactional
    public EmployeeDto update(@PathVariable Long id, @Valid @RequestBody EmployeeRequest r, org.springframework.security.core.Authentication auth) {
        Person p = find(id);
        Long oldChurch = p.getChurch().getId();
        String oldPosition = p.getPosition();
        if (!oldChurch.equals(r.churchId()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "To move someone to another church, ask for a transfer in HR > Transfers. It needs an approver's decision.");
        apply(p, r, true, isAdmin(auth));
        p = persons.save(p);
        recordPosting(p, oldChurch, oldPosition);
        return dto(p);
    }

    /** Moving to another church, or taking another position, closes the current posting and opens a new one. */
    private void recordPosting(Person p, Long oldChurchId, String oldPosition) {
        if (WorkingStatus.CHURCH_MEMBER.equals(p.getWorkingStatus())) return;
        var open = postings.findFirstByPersonIdAndEndDateIsNullOrderByStartDateDescIdDesc(p.getId());
        boolean same = open.isPresent() && oldChurchId != null && oldChurchId.equals(p.getChurch().getId())
                && java.util.Objects.equals(oldPosition, p.getPosition());
        if (same) return;
        open.ifPresent(o -> { o.setEndDate(Times.today()); postings.save(o); });
        EmployeePosting n = new EmployeePosting();
        n.setPersonId(p.getId()); n.setPlace(p.getChurch().getName()); n.setPosition(p.getPosition());
        n.setStartDate(oldChurchId == null && p.getHireDate() != null ? p.getHireDate() : Times.today());
        postings.save(n);
    }

    /** A new card: same ID number, five more years. */
    @PostMapping("/{id}/renew") @PreAuthorize(WRITE) @Transactional
    public EmployeeDto renew(@PathVariable Long id) {
        Person p = find(id);
        if (p.getEmployeeId() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This person has no employee ID");
        if (!idPay.renewalAllowed(id)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Card payment is switched on. Request a renewal bill in the ID card payment section of this employee, pay it, then issue the card.");
        p.setIdIssuedOn(Times.today());
        p.setIdExpiresOn(Times.today().plusYears(5));
        return dto(persons.save(p));
    }

    /** Bulk load from the church's list. Someone already known (by system ID or the church's own number) is updated; everyone else gets a new ID. */
    @PostMapping("/import") @PreAuthorize(WRITE) @Transactional
    public ImportResult importRows(@RequestBody List<@Valid EmployeeRequest> rows) {
        int created = 0, updated = 0, missingPhone = 0;
        List<String> errors = new ArrayList<>();
        int n = 0;
        for (EmployeeRequest r : rows) {
            n++;
            try {
                String ref = blank(r.churchRef());
                Person p = null;
                if (ref != null) {
                    p = EmployeeIds.looksLikeId(ref) ? persons.findFirstByEmployeeIdIgnoreCase(EmployeeIds.normalize(ref)).orElse(null)
                            : persons.findFirstByChurchRefIgnoreCase(ref).orElse(null);
                }
                boolean isNew = p == null;
                if (!isNew && !p.getChurch().getId().equals(r.churchId()))
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, p.getFullName() + " already serves at " + p.getChurch().getName() + ". Use a transfer request to move them.");
                if (isNew) p = new Person();
                apply(p, r, false, false);
                persons.save(p);
                if (p.getPhone() == null && !p.isPhoneExempt()) missingPhone++;
                if (isNew) created++; else updated++;
            } catch (ResponseStatusException e) {
                errors.add("Row " + n + ": " + e.getReason());
            }
        }
        return new ImportResult(created, updated, errors, missingPhone);
    }

    /** strict = a person at the desk is registering someone, so the full identity is required. */
    private void apply(Person p, EmployeeRequest r, boolean strict, boolean admin) {
        Church church = churches.findById(r.churchId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Church not found"));
        String first = blank(r.firstName()), middle = blank(r.middleName()), last = blank(r.lastName()), mother = blank(r.motherName());
        if (first == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter the first name");
        if (strict && middle == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter the middle name (father's name)");
        if (strict && last == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter the last name (grandfather's name)");
        if (strict && mother == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter the mother's name");
        p.setTitle(options.optionalTitle(r.title()));
        p.setFirstName(first); p.setMiddleName(middle); p.setLastName(last); p.setMotherName(mother);
        p.setFullName(String.join(" ", Stream.of(first, middle, last).filter(x -> x != null).toList()));
        String ref = blank(r.churchRef());
        if (ref != null && !EmployeeIds.looksLikeId(ref)) p.setChurchRef(ref); else if (ref == null) p.setChurchRef(null);
        p.setChurch(church);
        if (blank(r.phone()) != null && !com.churchdesk.util.Phones.isMobile(r.phone()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, com.churchdesk.util.Phones.BAD);
        if (r.extraPhones() != null) for (String x : r.extraPhones())
            if (x != null && !x.isBlank() && !com.churchdesk.util.Phones.isMobile(x)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, com.churchdesk.util.Phones.BAD);
        p.setPhone(blank(r.phone())); p.setEmail(blank(r.email()));
        if (r.extraPhones() != null) p.setExtraPhoneList(r.extraPhones());
        if (r.phoneExempt() != null && admin) p.setPhoneExempt(r.phoneExempt());
        if (admin) {
            // a serving employee always has a salary on record
            if (strict && r.salary() == null && !"CHURCH_MEMBER".equals(r.workingStatus()))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter the monthly salary.");
            p.setSalary(r.salary()); // salary is the administrator's alone
        }
        // the phone number is mandatory; only the administrator can allow a person to have none
        if (strict && p.getPhone() == null && !p.isPhoneExempt())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter a phone number. Only the administrator can allow a person without one.");
        p.setProfession(blank(r.profession())); p.setPosition(blank(r.position()));
        // the holders of the four key positions can always be reached: no exception, not even from the administrator
        if (strict && com.churchdesk.util.KeyPositions.is(p.getPosition()) && p.getPhone() == null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A phone number is needed for " + p.getPosition().trim() + ". Every church must be able to reach this person.");
        p.setGender(blank(r.gender()));
        p.setBirthDate(r.birthDate()); p.setHireDate(r.hireDate());
        p.setAddress(blank(r.address())); p.setNotes(blank(r.notes()));
        p.setChristianName(blank(r.christianName())); p.setFatherConfessor(blank(r.fatherConfessor()));
        p.setSpiritualRank(blank(r.spiritualRank())); p.setOrdainedOn(r.ordainedOn());
        p.setWorkingStatus(options.requireWorkingStatus(r.workingStatus()));
        if (p.getEmployeeId() == null && !WorkingStatus.CHURCH_MEMBER.equals(r.workingStatus()))
            p.assignId(EmployeeIds.generate(persons::existsByEmployeeId));
        if (p.getEmployeeId() != null && r.idExpiresOn() != null) p.setIdExpiresOn(r.idExpiresOn());
    }

    private static boolean adminNow() { return isAdmin(org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication()); }

    /** Every case this person is in, with its issues; court issues are flagged. Cases the viewer may not open are only counted. */
    @GetMapping("/{id}/cases") @PreAuthorize(READ) @Transactional(readOnly = true)
    public PersonCases casesOf(@PathVariable Long id, org.springframework.security.core.Authentication auth) {
        find(id);
        var me = current.get(auth);
        java.util.Map<Long, ChurchCase> byId = new java.util.LinkedHashMap<>();
        java.util.Map<Long, String> role = new java.util.HashMap<>();
        for (CaseParty cp : partyRepo.findByPersonIdOrderByIdDesc(id)) {
            byId.putIfAbsent(cp.getChurchCase().getId(), cp.getChurchCase());
            role.merge(cp.getChurchCase().getId(), cp.getRole().name(), (a, b) -> a.equals(b) ? a : "BOTH");
        }
        List<PersonCase> out = new ArrayList<>();
        int hidden = 0;
        for (ChurchCase c : byId.values()) {
            if (!access.canView(c, me)) { hidden++; continue; }
            List<CaseIssueLine> lines = c.getIssues().stream()
                    .map(i -> new CaseIssueLine(options.issueTypeLabel(i.getCategory()), i.getStatus().name(), i.getCourtAt() != null || i.getStatus() == IssueStatus.COURT)).toList();
            out.add(new PersonCase(c.getId(), c.getCode(), role.get(c.getId()), c.getStatus().name(), c.getCreatedAt(), lines.stream().anyMatch(CaseIssueLine::court), lines));
        }
        out.sort((a, b) -> Boolean.compare(b.hasCourt(), a.hasCourt()));
        return new PersonCases(out, hidden);
    }

    private static boolean isAdmin(org.springframework.security.core.Authentication auth) {
        return auth != null && auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
    }

    private Person find(Long id) { return persons.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Employee not found")); }
    private static String blank(String s) { return s == null || s.isBlank() ? null : s.trim(); }

    private EmployeeDto dto(Person p) {
        LocalDate exp = p.getIdExpiresOn();
        return new EmployeeDto(p.getId(), p.getEmployeeId(), p.getChurchRef(), p.getFirstName(), p.getMiddleName(), p.getLastName(), p.getFullName(),
                p.getMotherName(), p.getChurch().getId(), p.getChurch().getName(), p.getPhone(), p.getEmail(), p.getProfession(), p.getPosition(),
                p.getGender(), p.getBirthDate(), p.getHireDate(), p.getAddress(), p.getNotes(),
                p.getChristianName(), p.getFatherConfessor(), p.getSpiritualRank(), p.getOrdainedOn(),
                p.getTitle(), p.getWorkingStatus(), p.getPhotoFile() != null, p.getIdIssuedOn(), exp, exp != null && exp.isBefore(Times.today()),
                partyRepo.countCases(p.getId()), partyRepo.countCasesWithStatus(p.getId(), java.util.List.of(CaseStatus.OPEN, CaseStatus.REFERRED, CaseStatus.COURT)),
                partyRepo.countCasesAs(p.getId(), PartyRole.SUBJECT), docs.countByPersonId(p.getId()),
                p.getExtraPhoneList(), p.isPhoneExempt(), adminNow() ? p.getSalary() : null);
    }
}
