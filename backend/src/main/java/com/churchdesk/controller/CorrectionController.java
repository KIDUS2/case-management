package com.churchdesk.controller;

import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import com.churchdesk.dto.request.IssueFix;
import com.churchdesk.dto.request.PartyFix;
import com.churchdesk.dto.response.CaseDetail;
import com.churchdesk.security.CurrentUser;
import com.churchdesk.service.CorrectionService;

/** Fixing mistakes in a case. The administrator any time; officers and reception until the case is finished. */
@RestController
@RequestMapping("/api")
@PreAuthorize("hasAnyRole('ADMIN','OFFICER','RECEPTION')")
public class CorrectionController {
    private final CorrectionService corrections;
    private final CurrentUser current;

    public CorrectionController(CorrectionService corrections, CurrentUser current) { this.corrections = corrections; this.current = current; }

    @PutMapping("/cases/{id}/people/{personId}")
    public CaseDetail person(@PathVariable Long id, @PathVariable Long personId, @Valid @RequestBody PartyFix r, Authentication auth) {
        return corrections.correctPerson(id, personId, r, current.get(auth));
    }

    @PutMapping("/cases/{id}/issues/{issueId}")
    public CaseDetail issue(@PathVariable Long id, @PathVariable Long issueId, @Valid @RequestBody IssueFix r, Authentication auth) {
        return corrections.correctIssue(id, issueId, r, current.get(auth));
    }
}
