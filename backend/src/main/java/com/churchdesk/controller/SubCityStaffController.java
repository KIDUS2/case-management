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

/** A sub-city office manages the staff of its own departments. */
@RestController
@RequestMapping("/api/subcity/staff")
@PreAuthorize("hasRole('SUBCITY')")
public class SubCityStaffController {
    private final UserService service;
    private final CurrentUser current;
    public SubCityStaffController(UserService service, CurrentUser current) { this.service = service; this.current = current; }

    @GetMapping public List<UserDto> list(Authentication auth) { return service.subCityStaff(current.get(auth)); }

    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public UserDto create(@Valid @RequestBody CreateUserRequest r, Authentication auth) { return service.createSubCityStaff(r, current.get(auth)); }

    @PutMapping("/{id}")
    public UserDto update(@PathVariable Long id, @Valid @RequestBody UpdateUserRequest r, Authentication auth) { return service.updateSubCityStaff(id, r, current.get(auth)); }
}
