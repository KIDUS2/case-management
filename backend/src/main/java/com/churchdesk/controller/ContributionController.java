package com.churchdesk.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import com.churchdesk.security.CurrentUser;
import com.churchdesk.service.ContributionService;

/** Optional: church income and the share sent to the diocese. Everything answers "not switched on" until the administrator enables it. */
@RestController
@RequestMapping("/api/contributions")
public class ContributionController {
    private static final String SEE = "hasAnyRole('ADMIN','OFFICER','SERA_ASKIYAJIE','PAPAS','SUBCITY')";
    private static final String WRITE = "hasAnyRole('ADMIN','OFFICER','SUBCITY')";
    private static final String DIOCESE = "hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS')";
    private final ContributionService svc;
    private final CurrentUser current;
    public ContributionController(ContributionService svc, CurrentUser current) { this.svc = svc; this.current = current; }

    @GetMapping("/settings") @PreAuthorize(SEE)
    public ContributionService.Settings settings() { return svc.settings(); }

    @PutMapping("/settings") @PreAuthorize("hasRole('ADMIN')")
    public ContributionService.Settings save(@RequestBody ContributionService.Settings in, Authentication a) { return svc.save(in, a); }

    @GetMapping("/summary") @PreAuthorize(SEE)
    public ContributionService.Summary summary(@RequestParam String period, Authentication a) { return svc.summary(period, current.get(a)); }

    @GetMapping("/church/{id}") @PreAuthorize(SEE)
    public List<ContributionService.Entry> ledger(@PathVariable Long id, @RequestParam(defaultValue = "") String period, Authentication a) { return svc.ledger(id, period, current.get(a)); }

    @PostMapping("/income") @PreAuthorize(WRITE)
    public void income(@RequestBody ContributionService.IncomeIn in, Authentication a) { svc.addIncome(in, current.get(a)); }

    @DeleteMapping("/income/{id}") @PreAuthorize("hasRole('ADMIN')")
    public void deleteIncome(@PathVariable Long id, Authentication a) { svc.deleteIncome(id, current.get(a)); }

    @PostMapping("/payments") @PreAuthorize(WRITE)
    public void pay(@RequestBody ContributionService.PaymentIn in, Authentication a) { svc.addPayment(in, current.get(a)); }

    @PostMapping("/payments/{id}/received") @PreAuthorize("hasRole('SUBCITY')")
    public void received(@PathVariable Long id, Authentication a) { svc.received(id, current.get(a)); }

    @PostMapping("/payments/{id}/confirm") @PreAuthorize(DIOCESE)
    public void confirm(@PathVariable Long id, Authentication a) { svc.confirm(id, current.get(a)); }
}
