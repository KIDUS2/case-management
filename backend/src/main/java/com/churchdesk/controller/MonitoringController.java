package com.churchdesk.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import com.churchdesk.service.MonitoringService;

/** Evaluations and the watch list. For the people who run HR; evaluations are private to them. */
@RestController
@RequestMapping("/api/monitoring")
@PreAuthorize("hasAnyRole('ADMIN','OFFICER','SERA_ASKIYAJIE','PAPAS')")
public class MonitoringController {
    private final MonitoringService svc;
    public MonitoringController(MonitoringService svc) { this.svc = svc; }

    @GetMapping("/overview")
    public MonitoringService.Overview overview() { return svc.overview(); }

    @GetMapping("/employee/{id}")
    public List<MonitoringService.Evaluation> history(@PathVariable Long id) { return svc.history(id); }

    @PostMapping("/employee/{id}")
    public void add(@PathVariable Long id, @RequestBody MonitoringService.EvalIn in, Authentication a) { svc.add(id, in, a); }

    @PostMapping("/evaluations/{id}/followed-up")
    public void followedUp(@PathVariable Long id, Authentication a) { svc.followedUp(id, a); }

    @DeleteMapping("/evaluations/{id}") @PreAuthorize("hasRole('ADMIN')")
    public void delete(@PathVariable Long id, Authentication a) { svc.delete(id, a); }
}
