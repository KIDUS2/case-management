package com.churchdesk.dto.response;

import java.math.BigDecimal;
import java.time.Instant;

public record CharityDto(Long id, String code, Long churchId, String churchName, String subCity, String requestType, String details, BigDecimal amount,
                         String status, String decisionNote, String requestedBy, Instant createdAt, String decidedBy, Instant decidedAt, Instant doneAt) {}
