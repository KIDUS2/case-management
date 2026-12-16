package com.churchdesk.dto.response;

import java.time.Instant;
import java.util.List;

public record AnnouncementDto(Long id, String subject, String audience, int casesCount, int sentCount, String sentBy, Instant createdAt) {
    public record Template(Long id, String name, String subjectAm, String subjectEn, String bodyAm, String bodyEn) {}
    /** How many cases an audience reaches, before anything is sent. */
    public record Reach(int cases, List<String> codes) {}
    public record Result(int cases, int reached, Instant scheduledFor) {}
    public record Scheduled(Long id, String subject, String audience, Instant sendAt, String status, String result, String createdBy) {}
}
