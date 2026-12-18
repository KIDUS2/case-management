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
import com.churchdesk.security.CurrentUser;
import com.churchdesk.service.UserService;

/** The head of the HR office, or of a department, manages the staff accounts of that unit. */
@RestController
@RequestMapping("/api/unit/staff")
@PreAuthorize("hasAnyRole('HR','DEPARTMENT')")
public class UnitStaffController {
    private final UserService service;
    private final CurrentUser current;
    public UnitStaffController(UserService service, CurrentUser current) { this.service = service; this.current = current; }

    @GetMapping public List<UserDto> list(Authentication auth) { return service.unitStaff(current.get(auth)); }

    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public UserDto create(@Valid @RequestBody CreateUserRequest r, Authentication auth) { return service.createUnitStaff(r, current.get(auth)); }

    @PutMapping("/{id}")
    public UserDto update(@PathVariable Long id, @Valid @RequestBody UpdateUserRequest r, Authentication auth) { return service.updateUnitStaff(id, r, current.get(auth)); }
}
