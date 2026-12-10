package com.churchdesk.model;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

/** A request to move one employee to another church. PENDING until an approver decides. */
@Entity
@Table(name = "transfer_request")
public class TransferRequest {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "batch_id", nullable = false) private String batchId;
    @Column(name = "person_id", nullable = false) private Long personId;
    @Column(name = "from_church_id", nullable = false) private Long fromChurchId;
    @Column(name = "to_church_id") private Long toChurchId;
    @Column(nullable = false) private String kind = "TRANSFER";
    @Column(name = "exit_kind") private String exitKind;
    @Column(name = "replacement_id") private Long replacementId;
    @Column(name = "new_position") private String newPosition;
    @Column(name = "effective_date") private LocalDate effectiveDate;
    @Column(nullable = false) private String reason;
    @Column(nullable = false) private String status = "PENDING";
    @Column(name = "requested_by", nullable = false) private String requestedBy;
    @Column(name = "requested_at", nullable = false) private Instant requestedAt = Instant.now();
    @Column(name = "decided_by") private String decidedBy;
    @Column(name = "decided_at") private Instant decidedAt;
    @Column(name = "decision_note") private String decisionNote;

    public Long getId() { return id; }
    public String getBatchId() { return batchId; }
    public void setBatchId(String v) { batchId = v; }
    public Long getPersonId() { return personId; }
    public void setPersonId(Long v) { personId = v; }
    public Long getFromChurchId() { return fromChurchId; }
    public void setFromChurchId(Long v) { fromChurchId = v; }
    public Long getToChurchId() { return toChurchId; }
    public void setToChurchId(Long v) { toChurchId = v; }
    public String getKind() { return kind; }
    public void setKind(String v) { kind = v; }
    public String getExitKind() { return exitKind; }
    public void setExitKind(String v) { exitKind = v; }
    public Long getReplacementId() { return replacementId; }
    public void setReplacementId(Long v) { replacementId = v; }
    public String getNewPosition() { return newPosition; }
    public void setNewPosition(String v) { newPosition = v; }
    public LocalDate getEffectiveDate() { return effectiveDate; }
    public void setEffectiveDate(LocalDate v) { effectiveDate = v; }
    public String getReason() { return reason; }
    public void setReason(String v) { reason = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { status = v; }
    public String getRequestedBy() { return requestedBy; }
    public void setRequestedBy(String v) { requestedBy = v; }
    public Instant getRequestedAt() { return requestedAt; }
    public String getDecidedBy() { return decidedBy; }
    public void setDecidedBy(String v) { decidedBy = v; }
    public Instant getDecidedAt() { return decidedAt; }
    public void setDecidedAt(Instant v) { decidedAt = v; }
    public String getDecisionNote() { return decisionNote; }
    public void setDecisionNote(String v) { decisionNote = v; }
}
