package com.churchdesk.model;

import jakarta.persistence.*;
import java.time.Instant;

/** A document a case still needs from the person (for example a letter or an ID copy). */
@Entity
@Table(name = "case_document_request")
public class CaseDocumentRequest {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "case_id", nullable = false) private Long caseId;
    @Column(nullable = false) private String what;
    @Column(name = "requested_by", nullable = false) private String requestedBy;
    @Column(name = "requested_at", nullable = false) private Instant requestedAt = Instant.now();
    @Column(name = "received_by") private String receivedBy;
    @Column(name = "received_at") private Instant receivedAt;

    public Long getId() { return id; }
    public Long getCaseId() { return caseId; }
    public void setCaseId(Long v) { caseId = v; }
    public String getWhat() { return what; }
    public void setWhat(String v) { what = v; }
    public String getRequestedBy() { return requestedBy; }
    public void setRequestedBy(String v) { requestedBy = v; }
    public Instant getRequestedAt() { return requestedAt; }
    public String getReceivedBy() { return receivedBy; }
    public void setReceivedBy(String v) { receivedBy = v; }
    public Instant getReceivedAt() { return receivedAt; }
    public void setReceivedAt(Instant v) { receivedAt = v; }
}
