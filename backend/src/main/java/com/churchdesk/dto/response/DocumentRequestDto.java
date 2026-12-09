package com.churchdesk.dto.response;

import java.time.Instant;

public record DocumentRequestDto(Long id, String what, String requestedBy, Instant requestedAt, String receivedBy, Instant receivedAt) {}
