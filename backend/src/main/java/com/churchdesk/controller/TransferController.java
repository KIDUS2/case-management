package com.churchdesk.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;
import com.churchdesk.dto.common.PageDto;
import com.churchdesk.repository.PersonRepository;
import com.churchdesk.service.TransferService;

/** Transfers between churches (single or bulk), with an approver, and the number of employees at each church. */
@RestController
@RequestMapping("/api/transfers")
public class TransferController {
    private static final String HR = "hasAnyRole('ADMIN','HR')";
    private static final String SEE = "hasAnyRole('ADMIN','HR','SERA_ASKIYAJIE','PAPAS')";
    public record Decision(Long id, String batchId, Boolean approve, String note) {}
    public record RulesIn(List<String> approverRoles, Boolean selfApprove) {}

    private final TransferService svc;
    private final PersonRepository persons;
    public TransferController(TransferService svc, PersonRepository persons) { this.svc = svc; this.persons = persons; }

    @GetMapping @PreAuthorize(SEE)
    public PageDto<TransferService.Line> list(@RequestParam(defaultValue = "") String status, @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "50") int size) {
        return svc.list(status, page, size);
    }

    @GetMapping("/pending-count") @PreAuthorize(SEE)
    public Map<String, Long> pending() { return Map.of("count", svc.pending(), "lettersWaiting", svc.lettersWaiting()); }

    @PostMapping @PreAuthorize(HR)
    public Map<String, String> create(@RequestBody TransferService.Create in, Authentication a) { return Map.of("batchId", svc.create(in, a)); }

    @PostMapping("/decide") @PreAuthorize(SEE)
    public Map<String, Integer> decide(@RequestBody Decision d, Authentication a) {
        if (d.id() == null && d.batchId() == null) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Which request?");
        return Map.of("moved", svc.decide(d.id(), d.batchId(), Boolean.TRUE.equals(d.approve()), d.note(), a));
    }

    /** Open places that fit the person in this request (same position, salary at least the same). */
    @GetMapping("/{id}/matches") @PreAuthorize(SEE)
    public java.util.List<com.churchdesk.service.VacancyService.Match> matches(@PathVariable Long id) { return svc.matches(id); }

    public record PlaceIn(Long churchId) {}

    @PutMapping("/{id}/place") @PreAuthorize(SEE)
    public void place(@PathVariable Long id, @RequestBody PlaceIn in, Authentication a) { svc.place(id, in.churchId(), a); }

    @DeleteMapping("/{id}") @PreAuthorize(HR)
    public void cancel(@PathVariable Long id, Authentication a) { svc.cancel(id, a); }

    @GetMapping("/rules") @PreAuthorize(SEE)
    public TransferService.Rules rules(Authentication a) { return svc.rules(a); }

    @PutMapping("/rules") @PreAuthorize("hasRole('ADMIN')")
    public TransferService.Rules saveRules(@RequestBody RulesIn in, Authentication a) { return svc.saveRules(in.approverRoles(), Boolean.TRUE.equals(in.selfApprove()), a); }

    public record Count(Long churchId, String church, String subCity, long employees) {}
    @GetMapping("/headcount") @PreAuthorize(SEE) @Transactional(readOnly = true)
    public List<Count> headcount() {
        return persons.headcountByChurch().stream().map(r -> new Count((Long) r[0], (String) r[1], (String) r[2], ((Number) r[3]).longValue())).toList();
    }
}
