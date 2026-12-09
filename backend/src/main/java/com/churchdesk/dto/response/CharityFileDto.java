package com.churchdesk.dto.response;

import java.time.Instant;

public record CharityFileDto(Long id, String originalName, String contentType, long size, String uploadedBy, Instant uploadedAt) {}
