package com.churchdesk.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.util.List;
import com.churchdesk.dto.response.DocumentRequestDto;
import com.churchdesk.enums.EventType;
import com.churchdesk.model.AppUser;
import com.churchdesk.model.CaseDocumentRequest;
import com.churchdesk.model.CaseEvent;
import com.churchdesk.model.ChurchCase;
import com.churchdesk.repository.CaseDocumentRequestRepository;
import com.churchdesk.repository.CaseEventRepository;
import com.churchdesk.repository.ChurchCaseRepository;

/** The office lists the documents a case still needs; when the person brings them they are added to the case and the request is marked received. */
@Service
public class DocumentRequestService {
    private final CaseDocumentRequestRepository repo;
    private final ChurchCaseRepository cases;
    private final CaseEventRepository events;
    private final AccessService access;

    public DocumentRequestService(CaseDocumentRequestRepository repo, ChurchCaseRepository cases, CaseEventRepository events, AccessService access) {
        this.repo = repo; this.cases = cases; this.events = events; this.access = access;
    }

    private ChurchCase viewable(Long caseId, AppUser me) {
        ChurchCase c = cases.findById(caseId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Case not found"));
        access.assertCanView(c, me);
        return c;
    }

    @Transactional(readOnly = true)
    public List<DocumentRequestDto> list(Long caseId, AppUser me) {
        viewable(caseId, me);
        return repo.findByCaseIdOrderByRequestedAtAsc(caseId).stream().map(this::dto).toList();
    }

    @Transactional
    public DocumentRequestDto add(Long caseId, String what, AppUser me) {
        viewable(caseId, me);
        if (what == null || what.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please write which document is needed.");
        CaseDocumentRequest r = new CaseDocumentRequest();
        r.setCaseId(caseId); r.setWhat(what.trim().length() > 500 ? what.trim().substring(0, 500) : what.trim()); r.setRequestedBy(me.getUsername());
        r = repo.save(r);
        events.save(new CaseEvent(caseId, null, EventType.NOTE, "Document needed: " + r.getWhat(), me.getUsername()));
        return dto(r);
    }

    @Transactional
    public DocumentRequestDto received(Long caseId, Long id, AppUser me) {
        viewable(caseId, me);
        CaseDocumentRequest r = repo.findById(id).filter(x -> x.getCaseId().equals(caseId)).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Request not found"));
        if (r.getReceivedAt() == null) {
            r.setReceivedBy(me.getUsername()); r.setReceivedAt(Instant.now());
            events.save(new CaseEvent(caseId, null, EventType.NOTE, "Document received: " + r.getWhat(), me.getUsername()));
        }
        return dto(r);
    }

    @Transactional
    public void remove(Long caseId, Long id, AppUser me) {
        viewable(caseId, me);
        repo.findById(id).filter(x -> x.getCaseId().equals(caseId)).ifPresent(repo::delete);
    }

    private DocumentRequestDto dto(CaseDocumentRequest r) { return new DocumentRequestDto(r.getId(), r.getWhat(), r.getRequestedBy(), r.getRequestedAt(), r.getReceivedBy(), r.getReceivedAt()); }
}
