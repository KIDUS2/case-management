package com.churchdesk.dto.response;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** What a person may see about their own case without signing in: progress only, never names or notes. */
public record PublicCaseStatus(String code, String status, int issues, int resolved, LocalDate appointmentDate, Integer appointmentSpot,
                               List<IssueLine> lines, boolean awaitingReview,
                               Instant registeredAt, Instant updatedAt, List<Step> timeline, String telegramUrl) {
    /** One step of the progress history in plain words: kind is REGISTERED, REFERRED, COURT, REVIEW, RESOLVED or APPOINTMENT. Never the staff's notes. */
    public record Step(String kind, Instant at) {}
    public record IssueLine(String category, String status) {}
    /** The answer to "send me a code": always the same words, so nobody can find out which cases exist. */
    public record CodeSent(String message, int validMinutes) {}
    /** After the right code: the case, a pass to look again until it runs out, and when it runs out. */
    public record Verified(PublicCaseStatus status, String token, Instant expiresAt) {}
}
