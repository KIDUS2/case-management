package com.churchdesk.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

/** A request for charity (help) from the diocese. The requester is a church, another diocese, an organisation or a person; the help is money, goods or both. The kind of request is a code from the REQUEST_TYPE list in Settings. */
@Entity
@Table(name = "charity_request")
public class CharityRequest {
    public static final String NEW = "NEW", APPROVED = "APPROVED", DECLINED = "DECLINED", DONE = "DONE";

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false, unique = true) private String code;
    @Column(name = "church_id") private Long churchId;
    @Column(name = "requester_type", nullable = false) private String requesterType = "CHURCH";
    @Column(name = "requester_name") private String requesterName;
    @Column(name = "requester_phone") private String requesterPhone;
    @Column(name = "requester_email") private String requesterEmail;
    @Column(name = "help_form", nullable = false) private String helpForm = "MONEY";
    @Column(columnDefinition = "text") private String items;
    @Column(name = "request_type", nullable = false) private String requestType;
    @Column(nullable = false, columnDefinition = "text") private String details;
    private BigDecimal amount;
    @Column(nullable = false) private String status = NEW;
    @Column(name = "decision_note", columnDefinition = "text") private String decisionNote;
    @Column(name = "requested_by", nullable = false) private String requestedBy;
    @Column(name = "created_at", nullable = false) private Instant createdAt = Instant.now();
    @Column(name = "decided_by") private String decidedBy;
    @Column(name = "decided_at") private Instant decidedAt;
    @Column(name = "reviewed_by") private String reviewedBy;
    @Column(name = "reviewed_at") private Instant reviewedAt;
    @Column(name = "done_by") private String doneBy;
    @Column(name = "done_at") private Instant doneAt;

    public String getRequesterType() { return requesterType; }
    public void setRequesterType(String v) { requesterType = v; }
    public String getRequesterName() { return requesterName; }
    public void setRequesterName(String v) { requesterName = v; }
    public String getRequesterPhone() { return requesterPhone; }
    public void setRequesterPhone(String v) { requesterPhone = v; }
    public String getRequesterEmail() { return requesterEmail; }
    public void setRequesterEmail(String v) { requesterEmail = v; }
    public String getHelpForm() { return helpForm; }
    public void setHelpForm(String v) { helpForm = v; }
    public String getItems() { return items; }
    public void setItems(String v) { items = v; }
    public Long getId() { return id; }
    public String getCode() { return code; }
    public void setCode(String v) { code = v; }
    public Long getChurchId() { return churchId; }
    public void setChurchId(Long v) { churchId = v; }
    public String getRequestType() { return requestType; }
    public void setRequestType(String v) { requestType = v; }
    public String getDetails() { return details; }
    public void setDetails(String v) { details = v; }
    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal v) { amount = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { status = v; }
    public String getDecisionNote() { return decisionNote; }
    public void setDecisionNote(String v) { decisionNote = v; }
    public String getRequestedBy() { return requestedBy; }
    public void setRequestedBy(String v) { requestedBy = v; }
    public Instant getCreatedAt() { return createdAt; }
    public String getDecidedBy() { return decidedBy; }
    public void setDecidedBy(String v) { decidedBy = v; }
    public Instant getDecidedAt() { return decidedAt; }
    public void setDecidedAt(Instant v) { decidedAt = v; }
    public String getDoneBy() { return doneBy; }
    public void setDoneBy(String v) { doneBy = v; }
    public Instant getDoneAt() { return doneAt; }
    public String getReviewedBy() { return reviewedBy; }
    public void setReviewedBy(String v) { reviewedBy = v; }
    public Instant getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(Instant v) { reviewedAt = v; }
    public void setDoneAt(Instant v) { doneAt = v; }
}
