package com.churchdesk.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import com.churchdesk.service.LetterService;

/** Authenticated letters. Staff issue them; anyone can check a code on the public page. */
@RestController
public class LetterController {
    private static final String HR = "hasAnyRole('ADMIN','OFFICER')";
    private static final String SEE = "hasAnyRole('ADMIN','OFFICER','SERA_ASKIYAJIE','PAPAS')";
    public record Revoke(String reason) {}
    private final LetterService svc;
    public LetterController(LetterService svc) { this.svc = svc; }

    @PostMapping("/api/letters") @PreAuthorize(HR)
    public LetterService.View issue(@RequestBody LetterService.Issue in, Authentication a) { return svc.issue(in, a); }

    @GetMapping("/api/letters") @PreAuthorize(SEE)
    public List<LetterService.View> recent() { return svc.recent(); }

    @GetMapping("/api/letters/person/{id}") @PreAuthorize(SEE)
    public List<LetterService.View> forPerson(@PathVariable Long id) { return svc.forPerson(id); }

    public record Given(String receivedBy) {}
    @GetMapping("/api/letters/waiting") @PreAuthorize(SEE)
    public List<LetterService.View> waiting() { return svc.waitingToBeGiven(); }

    @PostMapping("/api/letters/{id}/given") @PreAuthorize(HR)
    public LetterService.View given(@PathVariable Long id, @RequestBody Given g, Authentication a) { return svc.handOver(id, g.receivedBy(), a); }

    @PostMapping("/api/letters/{id}/revoke") @PreAuthorize("hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS')")
    public LetterService.View revoke(@PathVariable Long id, @RequestBody Revoke r, Authentication a) { return svc.revoke(id, r.reason(), a); }

    @GetMapping("/api/public/letters/{code}")
    public LetterService.Check check(@PathVariable String code) { return svc.check(code); }
}
