package com.churchdesk.model;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

/** A letter the office issued about a person. What it said is frozen here, so it can be checked later against the code printed on it. */
@Entity
@Table(name = "hr_letter")
public class HrLetter {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false, unique = true) private String code;
    @Column(name = "person_id", nullable = false) private Long personId;
    @Column(nullable = false) private String kind;
    private String addressee;
    @Column(nullable = false, columnDefinition = "text") private String body;
    @Column(name = "person_name", nullable = false) private String personName;
    @Column(name = "employee_id") private String employeeId;
    @Column(name = "church_name") private String churchName;
    private String position;
    @Column(name = "valid_until") private LocalDate validUntil;
    @Column(nullable = false) private String status = "ACTIVE";
    @Column(name = "issued_by", nullable = false) private String issuedBy;
    @Column(name = "issued_at", nullable = false) private Instant issuedAt = Instant.now();
    @Column(name = "revoked_by") private String revokedBy;
    @Column(name = "revoked_at") private Instant revokedAt;
    @Column(name = "revoke_reason") private String revokeReason;
    @Column(nullable = false) private int checks;
    @Column(name = "last_checked") private Instant lastChecked;
    @Column(name = "request_id") private Long requestId;
    @Column(name = "handed_over_at") private Instant handedOverAt;
    @Column(name = "handed_over_by") private String handedOverBy;
    @Column(name = "handed_over_to") private String handedOverTo;

    public Long getId() { return id; }
    public String getCode() { return code; }
    public void setCode(String v) { code = v; }
    public Long getPersonId() { return personId; }
    public void setPersonId(Long v) { personId = v; }
    public String getKind() { return kind; }
    public void setKind(String v) { kind = v; }
    public String getAddressee() { return addressee; }
    public void setAddressee(String v) { addressee = v; }
    public String getBody() { return body; }
    public void setBody(String v) { body = v; }
    public String getPersonName() { return personName; }
    public void setPersonName(String v) { personName = v; }
    public String getEmployeeId() { return employeeId; }
    public void setEmployeeId(String v) { employeeId = v; }
    public String getChurchName() { return churchName; }
    public void setChurchName(String v) { churchName = v; }
    public String getPosition() { return position; }
    public void setPosition(String v) { position = v; }
    public LocalDate getValidUntil() { return validUntil; }
    public void setValidUntil(LocalDate v) { validUntil = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { status = v; }
    public String getIssuedBy() { return issuedBy; }
    public void setIssuedBy(String v) { issuedBy = v; }
    public Instant getIssuedAt() { return issuedAt; }
    public String getRevokedBy() { return revokedBy; }
    public void setRevokedBy(String v) { revokedBy = v; }
    public Instant getRevokedAt() { return revokedAt; }
    public void setRevokedAt(Instant v) { revokedAt = v; }
    public String getRevokeReason() { return revokeReason; }
    public void setRevokeReason(String v) { revokeReason = v; }
    public int getChecks() { return checks; }
    public void setChecks(int v) { checks = v; }
    public Instant getLastChecked() { return lastChecked; }
    public void setLastChecked(Instant v) { lastChecked = v; }
    public Long getRequestId() { return requestId; }
    public void setRequestId(Long v) { requestId = v; }
    public Instant getHandedOverAt() { return handedOverAt; }
    public void setHandedOverAt(Instant v) { handedOverAt = v; }
    public String getHandedOverBy() { return handedOverBy; }
    public void setHandedOverBy(String v) { handedOverBy = v; }
    public String getHandedOverTo() { return handedOverTo; }
    public void setHandedOverTo(String v) { handedOverTo = v; }
}
