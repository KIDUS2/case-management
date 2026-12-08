package com.churchdesk.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import com.churchdesk.dto.request.CharityDecisionIn;
import com.churchdesk.dto.request.CharityRequestIn;
import com.churchdesk.dto.response.CharityDto;
import com.churchdesk.security.CurrentUser;
import com.churchdesk.service.CharityService;

@RestController
@RequestMapping("/api/charity")
public class CharityController {

    private final CharityService service;
    private final CurrentUser current;
    public CharityController(CharityService service, CurrentUser current) { this.service = service; this.current = current; }

    @GetMapping @PreAuthorize("hasAnyRole('ADMIN','OFFICER','RECEPTION','SUBCITY','SERA_ASKIYAJIE','PAPAS')")
    public List<CharityDto> list(Authentication auth) { return service.list(current.get(auth)); }

    @PostMapping @ResponseStatus(HttpStatus.CREATED) @PreAuthorize("hasAnyRole('ADMIN','OFFICER','RECEPTION','SUBCITY')")
    public CharityDto create(@Valid @RequestBody CharityRequestIn in, Authentication auth) { return service.create(in, current.get(auth)); }

    @PostMapping("/{id}/decision") @PreAuthorize("hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS')")
    public CharityDto decide(@PathVariable Long id, @Valid @RequestBody CharityDecisionIn in, Authentication auth) { return service.decide(id, in, current.get(auth)); }

    @PostMapping("/{id}/given") @PreAuthorize("hasAnyRole('ADMIN','OFFICER')")
    public CharityDto given(@PathVariable Long id, Authentication auth) { return service.done(id, current.get(auth)); }
}
