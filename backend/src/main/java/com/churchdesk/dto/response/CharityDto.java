package com.churchdesk.dto.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record CharityDto(Long id, String code, Long churchId, String churchName, String subCity, String requestType, String details, BigDecimal amount,
                         String status, String decisionNote, String requestedBy, Instant createdAt, String decidedBy, Instant decidedAt, Instant doneAt,
                         /** Only after a decision or "given": EMAIL_SENT, NO_EMAIL (no email address for the requester) or FAILED. */
                         String notice,
                         String requesterType, String requesterName, String requesterPhone, String requesterEmail, String helpForm, String items,
                         List<CharityFileDto> files, String reviewedBy) {}
