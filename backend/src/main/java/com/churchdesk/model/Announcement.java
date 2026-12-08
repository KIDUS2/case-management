package com.churchdesk.model;

import jakarta.persistence.*;
import java.time.Instant;

/** One announcement that was sent: what it said, to whom, and how many cases it reached. */
@Entity
@Table(name = "announcement")
public class Announcement {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false) private String subject;
    @Column(nullable = false) private String audience;
    @Column(name = "cases_count", nullable = false) private int casesCount;
    @Column(name = "sent_count", nullable = false) private int sentCount;
    @Column(name = "sent_by", nullable = false) private String sentBy;
    @Column(name = "created_at", nullable = false) private Instant createdAt = Instant.now();

    public Announcement() {}
    public Announcement(String subject, String audience, int casesCount, int sentCount, String sentBy) {
        this.subject = subject; this.audience = audience; this.casesCount = casesCount; this.sentCount = sentCount; this.sentBy = sentBy;
    }
    public Long getId() { return id; }
    public String getSubject() { return subject; }
    public String getAudience() { return audience; }
    public int getCasesCount() { return casesCount; }
    public int getSentCount() { return sentCount; }
    public String getSentBy() { return sentBy; }
    public Instant getCreatedAt() { return createdAt; }
}
