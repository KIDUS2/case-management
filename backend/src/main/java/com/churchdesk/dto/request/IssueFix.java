package com.churchdesk.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Corrects what an issue is about. */
public record IssueFix(@NotBlank @Size(max = 40) String category, @Size(max = 4000) String description) {}
