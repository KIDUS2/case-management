package com.churchdesk.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import com.churchdesk.model.CaseDocumentRequest;

public interface CaseDocumentRequestRepository extends JpaRepository<CaseDocumentRequest, Long> {
    List<CaseDocumentRequest> findByCaseIdOrderByRequestedAtAsc(Long caseId);
}
