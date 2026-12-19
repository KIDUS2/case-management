package com.churchdesk.service;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;
import com.churchdesk.dto.request.AccountProfileRequest;
import com.churchdesk.dto.request.ChangePasswordRequest;
import com.churchdesk.dto.request.CreateUserRequest;
import com.churchdesk.dto.request.UpdateUserRequest;
import com.churchdesk.dto.response.UserDto;
import com.churchdesk.enums.Role;
import com.churchdesk.model.AppUser;
import com.churchdesk.model.Department;
import com.churchdesk.repository.DepartmentRepository;
import com.churchdesk.repository.UserRepository;

@Service
public class UserService {
    private final UserRepository repo;
    private final DepartmentRepository departments;
    private final PasswordEncoder encoder;
    private final OptionService options;

    public UserService(UserRepository repo, DepartmentRepository departments, PasswordEncoder encoder, OptionService options) {
        this.repo = repo; this.departments = departments; this.encoder = encoder; this.options = options;
    }

    @Transactional(readOnly = true)
    public List<UserDto> list() { return repo.findAll().stream().filter(u -> !u.isDeleted()).map(UserDto::of).toList(); }

    /** Removes a user from the list and from signing in. The row and every record that names the user stay in the database. */
    @Transactional
    public void remove(Long id, String actingUsername) {
        AppUser u = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (u.getUsername().equals(actingUsername)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot delete your own account.");
        u.setActive(false); u.setDeleted(true); repo.save(u);
    }

    // ---- a sub-city office manages the staff of its own departments ----

    private String ownSubCity(AppUser actor) {
        if (actor.getRole() != Role.SUBCITY || actor.getSubCity() == null) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only a sub-city office can do this");
        return actor.getSubCity();
    }

    private boolean inSubCity(AppUser u, String sub) {
        return u.getRole() == Role.DEPARTMENT && u.getDepartment() != null && sub.equalsIgnoreCase(u.getDepartment().getSubCity());
    }

    private Department ownDepartment(Long id, String sub) {
        Department d = departments.findById(id == null ? -1L : id).orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please choose one of your departments"));
        if (!sub.equalsIgnoreCase(d.getSubCity())) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "That department is not in your sub-city");
        return d;
    }

    @Transactional(readOnly = true)
    public List<UserDto> subCityStaff(AppUser actor) {
        String sub = ownSubCity(actor);
        return repo.findAll().stream().filter(u -> inSubCity(u, sub)).map(UserDto::of).toList();
    }

    @Transactional
    public UserDto createSubCityStaff(CreateUserRequest r, AppUser actor) {
        Department d = ownDepartment(r.departmentId(), ownSubCity(actor));
        return create(new CreateUserRequest(r.username(), r.fullName(), r.password(), Role.DEPARTMENT, d.getId(), r.phone(), r.email(), r.jobTitle(), false, null));
    }

    @Transactional
    public UserDto updateSubCityStaff(Long id, UpdateUserRequest r, AppUser actor) {
        String sub = ownSubCity(actor);
        AppUser u = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (!inSubCity(u, sub)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "That account is not in your sub-city");
        Long dept = r.departmentId();
        if (dept != null) ownDepartment(dept, sub);
        return update(id, new UpdateUserRequest(r.fullName(), Role.DEPARTMENT, r.active(), r.password(), dept, r.phone(), r.email(), r.jobTitle(), false, null), actor.getUsername());
    }

    // ---- the head of a unit (the HR office or one department) manages the staff of that unit ----

    private void requireHead(AppUser a) {
        if (!a.isUnitHead() || (a.getRole() != Role.HR && a.getRole() != Role.DEPARTMENT))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the head of a unit can manage its staff accounts.");
    }

    private boolean sameUnit(AppUser head, AppUser u) {
        if (head.getRole() == Role.HR) return u.getRole() == Role.HR;
        return u.getRole() == Role.DEPARTMENT && head.getDepartment() != null && u.getDepartment() != null
                && head.getDepartment().getId().equals(u.getDepartment().getId());
    }

    @Transactional(readOnly = true)
    public List<UserDto> unitStaff(AppUser actor) {
        requireHead(actor);
        return repo.findAll().stream().filter(u -> sameUnit(actor, u)).map(UserDto::of).toList();
    }

    @Transactional
    public UserDto createUnitStaff(CreateUserRequest r, AppUser actor) {
        requireHead(actor);
        Long dept = actor.getRole() == Role.DEPARTMENT && actor.getDepartment() != null ? actor.getDepartment().getId() : null;
        return create(new CreateUserRequest(r.username(), r.fullName(), r.password(), actor.getRole(), dept, r.phone(), r.email(), null, false, null));
    }

    @Transactional
    public UserDto updateUnitStaff(Long id, UpdateUserRequest r, AppUser actor) {
        requireHead(actor);
        AppUser u = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (!sameUnit(actor, u)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "That account is not in your unit.");
        if (u.isUnitHead()) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the administrator can change a head of unit.");
        return update(id, new UpdateUserRequest(r.fullName(), null, r.active(), r.password(), null, r.phone(), r.email(), null, null, null), actor.getUsername());
    }

    /** The administrator names (or removes) the head of the HR office or of a department. */
    @Transactional
    public UserDto setUnitHead(Long id, boolean head) {
        AppUser u = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (head && u.getRole() != Role.HR && u.getRole() != Role.DEPARTMENT)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only HR and department staff can be a head of unit.");
        u.setUnitHead(head);
        return UserDto.of(u);
    }

    @Transactional
    public UserDto setCanNotice(Long id, boolean on) {
        AppUser u = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (on && u.getRole() != Role.DEPARTMENT && u.getRole() != Role.OFFICER && u.getRole() != Role.RECEPTION)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only department staff, case officers and reception can be given this. Sera Askiyajie, Papas and the administrator can always post.");
        u.setCanNotice(on);
        return UserDto.of(u);
    }

    /** Lets a department or officer account also open HR management. Needs no other role: the account keeps its own work. */
    @Transactional
    public UserDto setHrAccess(Long id, boolean on) {
        AppUser u = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (on && u.getRole() != Role.DEPARTMENT && u.getRole() != Role.OFFICER)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only department staff and case officers can be given HR access. An HR account already has it.");
        u.setHrAccess(on);
        return UserDto.of(u);
    }

    @Transactional
    public UserDto create(CreateUserRequest r) {
        String username = r.username().trim().toLowerCase();
        if (repo.existsByUsername(username)) throw new ResponseStatusException(HttpStatus.CONFLICT, "That username is already taken");
        AppUser u = new AppUser();
        u.setUsername(username);
        u.setFullName(r.fullName().trim());
        u.setPasswordHash(encoder.encode(r.password()));
        u.setMustChangePassword(true);
        u.setRole(r.role());
        u.setDepartment(departmentFor(r.role(), r.departmentId()));
        u.setSubCity(subCityFor(r.role(), r.subCity()));
        u.setPhone(blank(r.phone())); u.setEmail(blank(r.email())); u.setJobTitle(blank(r.jobTitle()));
        u.setCanViewAll(Boolean.TRUE.equals(r.canViewAll()));
        return UserDto.of(repo.save(u));
    }

    @Transactional
    public UserDto update(Long id, UpdateUserRequest r, String actingUsername) {
        AppUser u = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        boolean self = u.getUsername().equals(actingUsername);
        if (self && ((r.active() != null && !r.active()) || (r.role() != null && r.role() != Role.ADMIN)))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You can’t deactivate or demote your own account");
        boolean actorIsAdmin = repo.findByUsername(actingUsername).map(a -> a.getRole() == Role.ADMIN).orElse(false);
        // the role, the department and the job title are set by the administrator only
        if (!actorIsAdmin && ((r.role() != null && r.role() != u.getRole()) || (r.jobTitle() != null && !java.util.Objects.equals(blank(r.jobTitle()), blank(u.getJobTitle())))
                || (r.departmentId() != null && (u.getDepartment() == null || !r.departmentId().equals(u.getDepartment().getId())))))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the administrator can change a role, a department or a job title.");
        if (r.fullName() != null && !r.fullName().isBlank()) u.setFullName(r.fullName().trim());
        Role role = r.role() != null ? r.role() : u.getRole();
        Long deptId = r.departmentId() != null ? r.departmentId() : (u.getDepartment() == null ? null : u.getDepartment().getId());
        u.setRole(role);
        u.setDepartment(departmentFor(role, deptId));
        u.setSubCity(subCityFor(role, r.subCity() != null ? r.subCity() : u.getSubCity()));
        if (r.active() != null) u.setActive(r.active());
        if (r.phone() != null) u.setPhone(blank(r.phone()));
        if (r.email() != null) u.setEmail(blank(r.email()));
        if (r.jobTitle() != null) u.setJobTitle(blank(r.jobTitle()));
        if (r.canViewAll() != null) u.setCanViewAll(r.canViewAll());
        if (r.password() != null) { u.setPasswordHash(encoder.encode(r.password())); u.setMustChangePassword(true); u.setFailedAttempts(0); u.setLockedUntil(null); }
        return UserDto.of(u);
    }

    @Transactional
    public UserDto updateProfile(AppUser who, AccountProfileRequest r) {
        AppUser u = repo.findById(who.getId()).orElseThrow();
        u.setFullName(r.fullName().trim());
        u.setPhone(blank(r.phone())); u.setEmail(blank(r.email()));
        if (who.getRole() == Role.ADMIN) u.setJobTitle(blank(r.jobTitle()));   // the job title is the administrator's to set
        return UserDto.of(u);
    }

    /** A sub-city office must be tied to one sub-city from the list; every other role has none. */
    private String subCityFor(Role role, String subCity) {
        if (role != Role.SUBCITY) return null;
        if (subCity == null || subCity.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please choose the sub-city for this account");
        return options.requireSubCity(subCity);
    }

    private static String blank(String s) { return s == null || s.isBlank() ? null : s.trim(); }

    @Transactional
    public void changePassword(AppUser who, ChangePasswordRequest r) {
        AppUser u = repo.findById(who.getId()).orElseThrow();
        if (!encoder.matches(r.currentPassword(), u.getPasswordHash()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Your current password is not correct");
        if (encoder.matches(r.newPassword(), u.getPasswordHash()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please choose a password different from the current one");
        u.setPasswordHash(encoder.encode(r.newPassword()));
        u.setMustChangePassword(false);
    }

    /** Only department staff belong to a department, and they must belong to one. */
    private Department departmentFor(Role role, Long departmentId) {
        if (role != Role.DEPARTMENT) return null;
        if (departmentId == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please choose the department this person works in");
        return departments.findById(departmentId).orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Department not found"));
    }
}
