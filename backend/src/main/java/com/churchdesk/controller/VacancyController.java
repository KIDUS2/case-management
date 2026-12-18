package com.churchdesk.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import com.churchdesk.service.VacancyService;

/** Open places in the churches, by church, sub-city and the whole diocese. */
@RestController
@RequestMapping("/api/vacancies")
public class VacancyController {
    private static final String SEE = "hasAnyRole('ADMIN','OFFICER','SERA_ASKIYAJIE','PAPAS','HR','NOTICES')";
    private static final String SET = "hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS')";
    private final VacancyService svc;
    public VacancyController(VacancyService svc) { this.svc = svc; }

    @GetMapping @PreAuthorize(SEE)
    public VacancyService.Overview overview(Authentication a) { return svc.overview(canSet(a)); }

    /** Only the senior offices see and set the salaries of positions. */
    private static boolean canSet(Authentication a) { return a != null && a.getAuthorities().stream().anyMatch(x -> java.util.Set.of("ROLE_ADMIN", "ROLE_SERA_ASKIYAJIE", "ROLE_PAPAS").contains(x.getAuthority())); }

    @PutMapping("/template") @PreAuthorize(SET)
    public void template(@RequestBody List<VacancyService.TemplateItem> items, Authentication a) { svc.saveTemplate(items, a); }

    @GetMapping("/church/{id}") @PreAuthorize(SEE)
    public List<VacancyService.ChurchItem> church(@PathVariable Long id, Authentication a) { return svc.churchItems(id, canSet(a)); }

    @PutMapping("/church/{id}") @PreAuthorize(SET)
    public void saveChurch(@PathVariable Long id, @RequestBody List<VacancyService.ChurchItem> items, Authentication a) { svc.saveChurch(id, items, a); }
}
