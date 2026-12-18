package com.churchdesk.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;
import com.churchdesk.dto.request.DepartmentRequest;
import com.churchdesk.dto.response.DepartmentDto;
import com.churchdesk.model.Department;
import com.churchdesk.repository.DepartmentRepository;
import com.churchdesk.repository.UserRepository;
import com.churchdesk.service.OptionService;
import com.churchdesk.security.CurrentUser;
import com.churchdesk.model.AppUser;
import com.churchdesk.enums.Role;
import org.springframework.security.core.Authentication;

/** Everyone signed in can read the list (to refer an issue); only the admin changes it. */
@RestController
@RequestMapping("/api/departments")
public class DepartmentController {

    private final DepartmentRepository repo;
    private final UserRepository users;

    private final OptionService options;
    private final CurrentUser current;
    public DepartmentController(DepartmentRepository repo, UserRepository users, OptionService options, CurrentUser current) { this.repo = repo; this.users = users; this.options = options; this.current = current; }

    @GetMapping
    /** The administrator sees all; a sub-city sees its own; everyone else sees the diocese's departments. */
    public List<DepartmentDto> list(Authentication auth) {
        AppUser me = current.get(auth);
        return repo.findAllByOrderByNameAsc().stream().filter(d -> switch (me.getRole()) {
            case ADMIN, SERA_ASKIYAJIE, PAPAS -> true;
            case SUBCITY -> me.getSubCity() != null && me.getSubCity().equalsIgnoreCase(d.getSubCity());
            default -> d.getSubCity() == null;
        }).map(this::dto).toList();
    }

    /** The administrator may touch any department; a sub-city office only its own. */
    private void assertCanEdit(AppUser me, Department d) {
        if (me.getRole().hasFullAccess()) return;
        if (me.getRole() == Role.SUBCITY && me.getSubCity() != null && me.getSubCity().equalsIgnoreCase(d.getSubCity())) return;
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only change your own sub-city's departments");
    }

    @PostMapping @ResponseStatus(HttpStatus.CREATED) @PreAuthorize("hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS','SUBCITY')") @Transactional
    public DepartmentDto create(@Valid @RequestBody DepartmentRequest r, Authentication auth) {
        AppUser me = current.get(auth);
        String name = r.name().trim();
        String sub = me.getRole() == Role.SUBCITY ? me.getSubCity() : (r.subCity() == null || r.subCity().isBlank() ? null : r.subCity().trim());
        if (me.getRole() == Role.SUBCITY && sub == null) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your account has no sub-city");
        boolean taken = sub == null ? repo.existsByNameIgnoreCaseAndSubCityIsNull(name) : repo.existsByNameIgnoreCaseAndSubCityIgnoreCase(name, sub);
        if (taken) throw new ResponseStatusException(HttpStatus.CONFLICT, "A department with that name already exists");
        Department d = new Department();
        d.setName(name);
        d.setSubCity(sub);
        d.setHandlesCategory(r.handlesCategory() == null || r.handlesCategory().isBlank() ? null : options.requireIssueType(r.handlesCategory()));
        applySpots(d, r);
        return dto(repo.save(d));
    }

    @PutMapping("/{id}") @PreAuthorize("hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS','SUBCITY')") @Transactional
    public DepartmentDto update(@PathVariable Long id, @Valid @RequestBody DepartmentRequest r, Authentication auth) {
        Department d = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Department not found"));
        assertCanEdit(current.get(auth), d);
        String name = r.name().trim();
        boolean taken = d.getSubCity() == null ? repo.existsByNameIgnoreCaseAndSubCityIsNull(name) : repo.existsByNameIgnoreCaseAndSubCityIgnoreCase(name, d.getSubCity());
        if (!name.equalsIgnoreCase(d.getName()) && taken)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A department with that name already exists");
        d.setName(name);
        d.setHandlesCategory(r.handlesCategory() == null || r.handlesCategory().isBlank() ? null : options.requireIssueType(r.handlesCategory()));
        if (r.active() != null) d.setActive(r.active());
        applySpots(d, r);
        return dto(d);
    }

    /** The extra work the whole department does in the app. Only the administrator decides this. */
    public record WorkRequest(boolean hr, boolean notice, boolean register, boolean announce, boolean bulk, boolean log, boolean send) {}

    @PutMapping("/{id}/work") @PreAuthorize("hasRole('ADMIN')") @Transactional
    public DepartmentDto work(@PathVariable Long id, @RequestBody WorkRequest r) {
        Department d = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Department not found"));
        d.setHrWork(r.hr());
        d.setNoticeWork(r.notice());
        d.setCanRegister(r.register());
        d.setAnnounceWork(r.announce());
        d.setBulkWork(r.bulk());
        d.setLogWork(r.log());
        d.setAnnounceSend(r.send());
        return dto(d);
    }

    /** Left out of the request means unchanged; 0 means no limit. */
    private void applySpots(Department d, DepartmentRequest r) {
        if (r.morningSpots() != null) d.setMorningSpots(r.morningSpots() == 0 ? null : r.morningSpots());
        if (r.afternoonSpots() != null) d.setAfternoonSpots(r.afternoonSpots() == 0 ? null : r.afternoonSpots());
    }

    private DepartmentDto dto(Department d) {
        return new DepartmentDto(d.getId(), d.getName(), d.getHandlesCategory(), d.isActive(), users.countByDepartmentId(d.getId()), d.getMorningSpots(), d.getAfternoonSpots(), d.getSubCity(), d.isHrWork(), d.isNoticeWork(), d.isCanRegister(), d.isAnnounceWork(), d.isBulkWork(), d.isLogWork(), d.isAnnounceSend());
    }
}
