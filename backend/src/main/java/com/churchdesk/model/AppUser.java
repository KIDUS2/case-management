package com.churchdesk.model;

import jakarta.persistence.*;
import java.time.Instant;
import com.churchdesk.enums.Role;

@Entity
@Table(name = "app_user")
public class AppUser {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false, unique = true) private String username;
    @Column(name = "full_name", nullable = false) private String fullName;
    @Column(name = "password_hash", nullable = false) private String passwordHash;
    @Enumerated(EnumType.STRING) @Column(nullable = false) private Role role;
    @Column(nullable = false) private boolean active = true;
    @Column(nullable = false) private boolean deleted = false;
    private String phone;
    @Column(name = "sub_city") private String subCity;
    private String email;
    @Column(name = "job_title") private String jobTitle;
    @Column(name = "can_view_all", nullable = false) private boolean canViewAll;
    @Column(name = "unit_head", nullable = false) private boolean unitHead;
    @Column(name = "hr_access", nullable = false) private boolean hrAccess;
    @Column(name = "can_notice", nullable = false) private boolean canNotice;
    @ManyToOne(fetch = FetchType.EAGER) @JoinColumn(name = "department_id") private Department department;
    @Column(name = "must_change_password", nullable = false) private boolean mustChangePassword;
    @Column(name = "failed_attempts", nullable = false) private int failedAttempts;
    @Column(name = "locked_until") private Instant lockedUntil;
    @Column(name = "created_at", nullable = false) private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public String getUsername() { return username; }
    public void setUsername(String v) { username = v; }
    public String getFullName() { return fullName; }
    public void setFullName(String v) { fullName = v; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String v) { passwordHash = v; }
    public Role getRole() { return role; }
    public void setRole(Role v) { role = v; }
    public Department getDepartment() { return department; }
    public void setDepartment(Department v) { department = v; }
    public String getSubCity() { return subCity; }
    public void setSubCity(String v) { subCity = v; }
    public String getPhone() { return phone; }
    public void setPhone(String v) { phone = v; }
    public String getEmail() { return email; }
    public void setEmail(String v) { email = v; }
    public String getJobTitle() { return jobTitle; }
    public void setJobTitle(String v) { jobTitle = v; }
    public boolean isCanViewAll() { return canViewAll; }
    public void setCanViewAll(boolean v) { canViewAll = v; }
    public boolean isCanNotice() { return canNotice; }
    public void setCanNotice(boolean v) { canNotice = v; }
    public boolean isHrAccess() { return hrAccess; }
    public void setHrAccess(boolean v) { hrAccess = v; }
    public boolean isUnitHead() { return unitHead; }
    public void setUnitHead(boolean v) { unitHead = v; }
    public boolean isDeleted() { return deleted; }
    public void setDeleted(boolean v) { deleted = v; }
    public boolean isActive() { return active; }
    public void setActive(boolean v) { active = v; }
    public int getFailedAttempts() { return failedAttempts; }
    public void setFailedAttempts(int v) { failedAttempts = v; }
    public Instant getLockedUntil() { return lockedUntil; }
    public void setLockedUntil(Instant v) { lockedUntil = v; }
    public boolean isMustChangePassword() { return mustChangePassword; }
    public void setMustChangePassword(boolean v) { mustChangePassword = v; }
}
