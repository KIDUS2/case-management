package com.churchdesk.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import com.churchdesk.dto.request.OptionEdit;
import com.churchdesk.dto.request.OptionRequest;
import com.churchdesk.dto.response.OptionDto;
import com.churchdesk.dto.response.OptionLists;
import com.churchdesk.service.OptionService;

@RestController
@RequestMapping("/api/options")
public class OptionController {

    private final OptionService service;
    public OptionController(OptionService service) { this.service = service; }

    /** Everyone signed in reads the lists; only the administrator changes them. */
    @GetMapping
    public OptionLists lists() { return service.lists(); }

    @PostMapping("/{list}") @ResponseStatus(HttpStatus.CREATED) @PreAuthorize("hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS','HR')")
    public OptionDto add(@PathVariable String list, @Valid @RequestBody OptionRequest r, org.springframework.security.core.Authentication auth) {
        hrOnlyPositions(auth, "POSITION".equalsIgnoreCase(list) || "TITLE".equalsIgnoreCase(list));
        return service.add(list.toUpperCase(), new OptionEdit(r.label(), r.labelAm(), r.icon(), r.active()));
    }

    @PutMapping("/item/{id}") @PreAuthorize("hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS','HR')")
    public OptionDto edit(@PathVariable Long id, @Valid @RequestBody OptionRequest r, org.springframework.security.core.Authentication auth) {
        hrOnlyPositions(auth, service.isPosition(id));
        return service.edit(id, new OptionEdit(r.label(), r.labelAm(), r.icon(), r.active()));
    }

    @DeleteMapping("/item/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) @PreAuthorize("hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS','HR')")
    public void delete(@PathVariable Long id, org.springframework.security.core.Authentication auth) { hrOnlyPositions(auth, service.isPosition(id)); service.delete(id); }

    /** The personnel office keeps the list of positions; every other list stays with the administrator and the diocese heads. */
    private static void hrOnlyPositions(org.springframework.security.core.Authentication auth, boolean isPositionList) {
        boolean hr = auth.getAuthorities().stream().anyMatch(a -> "ROLE_HR".equals(a.getAuthority()));
        if (hr && !isPositionList) throw new org.springframework.web.server.ResponseStatusException(HttpStatus.FORBIDDEN, "The personnel office can change the list of positions, and add a new title, only.");
    }
}
