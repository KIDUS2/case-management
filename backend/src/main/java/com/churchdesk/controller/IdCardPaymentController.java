package com.churchdesk.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;
import com.churchdesk.service.IdCardPaymentService;

/** Optional: the fee for an ID card, how it was paid, and the office confirming it. */
@RestController
@RequestMapping("/api/idcard")
public class IdCardPaymentController {
    private static final String READ = "hasAnyRole('ADMIN','OFFICER','RECEPTION','HR','SERA_ASKIYAJIE','PAPAS','CASHIER')";
    private static final String TELLER = "hasAnyRole('ADMIN','CASHIER','OFFICER')";             // takes the money and gives the receipt (an officer only while the administrator has allowed it)
    private static final String WINDOW = "hasAnyRole('ADMIN','OFFICER','CASHIER')";   // can see the bills
    private static final String DESK = "hasAnyRole('ADMIN','OFFICER','HR')";
    private final IdCardPaymentService svc;
    public IdCardPaymentController(IdCardPaymentService svc) { this.svc = svc; }

    private static boolean admin(Authentication a) { return a.getAuthorities().stream().anyMatch(x -> x.getAuthority().equals("ROLE_ADMIN")); }

    @GetMapping("/settings") @PreAuthorize(READ)
    public IdCardPaymentService.Settings settings() { return svc.settings(); }

    @PutMapping("/settings") @PreAuthorize("hasRole('ADMIN')")
    public IdCardPaymentService.Settings save(@RequestBody IdCardPaymentService.Settings in, Authentication a) { return svc.save(in, a); }

    @GetMapping("/bills") @PreAuthorize(WINDOW)
    public List<IdCardPaymentService.Bill> queue(@RequestParam(required = false) String status) { return svc.queue(status); }

    @GetMapping("/person/{id}") @PreAuthorize(READ)
    public IdCardPaymentService.PersonState person(@PathVariable Long id) { return svc.person(id); }

    @PostMapping("/person/{id}/bills") @PreAuthorize(DESK)
    public void request(@PathVariable Long id, @RequestBody Map<String, String> in, Authentication a) { svc.request(id, in.get("kind"), a); }

    @PostMapping("/bills/{id}/pay") @PreAuthorize(TELLER)
    public void pay(@PathVariable Long id, @RequestBody IdCardPaymentService.PayIn in, Authentication a) { svc.pay(id, in, a); }

    @PostMapping("/bills/{id}/confirm") @PreAuthorize(DESK)
    public void confirm(@PathVariable Long id, Authentication a) { svc.confirm(id, a, admin(a)); }

    @PostMapping("/bills/{id}/reject") @PreAuthorize(DESK)
    public void reject(@PathVariable Long id, @RequestBody Map<String, String> in, Authentication a) { svc.reject(id, in.get("reason"), a); }

    @PostMapping("/bills/{id}/cancel") @PreAuthorize(DESK)
    public void cancel(@PathVariable Long id, Authentication a) { svc.cancel(id, a); }

    @PostMapping("/bills/{id}/issue") @PreAuthorize(DESK)
    public Map<String, String> issue(@PathVariable Long id, Authentication a) { return Map.of("kind", svc.issue(id, a)); }
}
