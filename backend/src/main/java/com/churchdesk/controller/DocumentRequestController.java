package com.churchdesk.controller;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;
import com.churchdesk.dto.response.DocumentRequestDto;
import com.churchdesk.security.CurrentUser;
import com.churchdesk.service.DocumentRequestService;

@RestController
@RequestMapping("/api/cases/{caseId}/doc-requests")
@PreAuthorize("hasAnyRole('ADMIN','OFFICER','RECEPTION','SUBCITY','DEPARTMENT','SERA_ASKIYAJIE','PAPAS')")
public class DocumentRequestController {
    private final DocumentRequestService service;
    private final CurrentUser current;
    public DocumentRequestController(DocumentRequestService service, CurrentUser current) { this.service = service; this.current = current; }

    @GetMapping public List<DocumentRequestDto> list(@PathVariable Long caseId, Authentication auth) { return service.list(caseId, current.get(auth)); }

    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public DocumentRequestDto add(@PathVariable Long caseId, @RequestBody Map<String, String> body, Authentication auth) { return service.add(caseId, body.get("what"), current.get(auth)); }

    @PostMapping("/{id}/received")
    public DocumentRequestDto received(@PathVariable Long caseId, @PathVariable Long id, Authentication auth) { return service.received(caseId, id, current.get(auth)); }

    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@PathVariable Long caseId, @PathVariable Long id, Authentication auth) { service.remove(caseId, id, current.get(auth)); }
}
