package com.churchdesk.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "department")
public class Department {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false) private String name;
    /** The kind of issue this department normally handles (used to suggest it when referring). */
    @Column(name = "handles_category") private String handlesCategory;
    @Column(nullable = false) private boolean active = true;
    /** The sub-city this department belongs to; null for the diocese (main office). */
    @Column(name = "sub_city") private String subCity;
    @Column(name = "morning_spots") private Integer morningSpots;
    @Column(name = "afternoon_spots") private Integer afternoonSpots;
    /** Everyone in this department also uses HR management / may post public notices. */
    @Column(name = "hr_work", nullable = false) private boolean hrWork;
    @Column(name = "notice_work", nullable = false) private boolean noticeWork;
    /** Staff of this department may register cases themselves (off until the administrator switches it on). */
    @Column(name = "can_register", nullable = false) private boolean canRegister;
    /** Staff of this department read the Announcements page (read only). */
    @Column(name = "announce_work", nullable = false) private boolean announceWork;
    @Column(name = "bulk_work", nullable = false) private boolean bulkWork;
    @Column(name = "log_work", nullable = false) private boolean logWork;
    @Column(name = "announce_send", nullable = false) private boolean announceSend;
    @Column(name = "created_at", nullable = false) private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public String getName() { return name; }
    public void setName(String v) { name = v; }
    public String getSubCity() { return subCity; }
    public void setSubCity(String v) { subCity = v; }
    public Integer getMorningSpots() { return morningSpots; }
    public void setMorningSpots(Integer v) { morningSpots = v; }
    public Integer getAfternoonSpots() { return afternoonSpots; }
    public void setAfternoonSpots(Integer v) { afternoonSpots = v; }
    /** People per day the department can see, or null when no limit is set. */
    public Integer dailySpots() { return morningSpots == null && afternoonSpots == null ? null : (morningSpots == null ? 0 : morningSpots) + (afternoonSpots == null ? 0 : afternoonSpots); }
    public String getHandlesCategory() { return handlesCategory; }
    public void setHandlesCategory(String v) { handlesCategory = v; }
    public boolean isActive() { return active; }
    public void setActive(boolean v) { active = v; }
    public boolean isHrWork() { return hrWork; }
    public void setHrWork(boolean v) { hrWork = v; }
    public boolean isNoticeWork() { return noticeWork; }
    public void setNoticeWork(boolean v) { noticeWork = v; }
    public boolean isCanRegister() { return canRegister; }
    public void setCanRegister(boolean v) { canRegister = v; }
    public boolean isAnnounceWork() { return announceWork; }
    public void setAnnounceWork(boolean v) { announceWork = v; }
    public boolean isBulkWork() { return bulkWork; }
    public void setBulkWork(boolean v) { bulkWork = v; }
    public boolean isAnnounceSend() { return announceSend; }
    public void setAnnounceSend(boolean v) { announceSend = v; }
    public boolean isLogWork() { return logWork; }
    public void setLogWork(boolean v) { logWork = v; }
}
