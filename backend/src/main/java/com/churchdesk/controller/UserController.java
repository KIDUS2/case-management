package com.churchdesk.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import com.churchdesk.dto.request.CreateUserRequest;
import com.churchdesk.dto.request.UpdateUserRequest;
import com.churchdesk.dto.response.UserDto;
import com.churchdesk.service.UserService;

@RestController
@RequestMapping("/api/users")
@PreAuthorize("hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS')")
public class UserController {
    private final UserService service;
    public UserController(UserService service) { this.service = service; }

    @GetMapping public List<UserDto> list() { return service.list(); }

    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public UserDto create(@Valid @RequestBody CreateUserRequest r) { return service.create(r); }

    @PutMapping("/{id}/unit-head") @PreAuthorize("hasRole('ADMIN')")
    public UserDto unitHead(@PathVariable Long id, @RequestBody java.util.Map<String, Boolean> body) {
        return service.setUnitHead(id, Boolean.TRUE.equals(body.get("head")));
    }

    /** The administrator lets a department or officer account also use HR management. */
    @PutMapping("/{id}/hr-access") @PreAuthorize("hasRole('ADMIN')")
    public UserDto hrAccess(@PathVariable Long id, @RequestBody java.util.Map<String, Boolean> body) {
        return service.setHrAccess(id, Boolean.TRUE.equals(body.get("on")));
    }

    /** The administrator lets a department or officer account post notices on the public home page. */
    @PutMapping("/{id}/notice-access") @PreAuthorize("hasRole('ADMIN')")
    public UserDto noticeAccess(@PathVariable Long id, @RequestBody java.util.Map<String, Boolean> body) {
        return service.setCanNotice(id, Boolean.TRUE.equals(body.get("on")));
    }

    @DeleteMapping("/{id}") @PreAuthorize("hasRole('ADMIN')") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@PathVariable Long id, Authentication auth) { service.remove(id, auth.getName()); }

    @PutMapping("/{id}")
    public UserDto update(@PathVariable Long id, @Valid @RequestBody UpdateUserRequest r, Authentication auth) {
        return service.update(id, r, auth.getName());
    }
}
