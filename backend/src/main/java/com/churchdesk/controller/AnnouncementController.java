package com.churchdesk.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.util.List;
import com.churchdesk.dto.request.AnnouncementSendIn;
import com.churchdesk.dto.request.AnnouncementTemplateIn;
import com.churchdesk.dto.response.AnnouncementDto;
import com.churchdesk.security.CurrentUser;
import com.churchdesk.service.AnnouncementService;

@RestController
@RequestMapping("/api/announcements")
@PreAuthorize("hasAnyRole('ADMIN','OFFICER','RECEPTION','SERA_ASKIYAJIE','PAPAS')")
public class AnnouncementController {

    private final AnnouncementService service;
    private final CurrentUser current;
    public AnnouncementController(AnnouncementService service, CurrentUser current) { this.service = service; this.current = current; }

    @GetMapping("/templates")
    public List<AnnouncementDto.Template> templates() { return service.templates(); }

    @PostMapping("/templates") @ResponseStatus(HttpStatus.CREATED) @PreAuthorize("hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS')")
    public AnnouncementDto.Template add(@Valid @RequestBody AnnouncementTemplateIn in, Authentication auth) { return service.addTemplate(in, current.get(auth)); }

    @DeleteMapping("/templates/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) @PreAuthorize("hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS')")
    public void delete(@PathVariable Long id, Authentication auth) { service.deleteTemplate(id, current.get(auth)); }

    @GetMapping("/reach")
    public AnnouncementDto.Reach reach(@RequestParam String audience, @RequestParam(required = false) LocalDate date, @RequestParam(required = false) String code) {
        return service.reach(audience, date, code);
    }

    @PostMapping("/send")
    public AnnouncementDto.Result send(@Valid @RequestBody AnnouncementSendIn in, Authentication auth) { return service.send(in, current.get(auth)); }

    @GetMapping("/scheduled")
    public List<AnnouncementDto.Scheduled> scheduled() { return service.scheduled(); }

    @DeleteMapping("/scheduled/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancel(@PathVariable Long id, Authentication auth) { service.cancelScheduled(id, current.get(auth)); }

    /** HR may read what was sent, but cannot send or change anything. */
    @GetMapping @PreAuthorize("hasAnyRole('ADMIN','OFFICER','RECEPTION','SERA_ASKIYAJIE','PAPAS','HR')")
    public List<AnnouncementDto> history() { return service.history(); }
}
