package com.churchdesk.dto.request;

import jakarta.validation.constraints.*;

/** approve = true grants the request, false declines it; the note explains the decision. */
public record CharityDecisionIn(@NotNull Boolean approve, @Size(max = 2000) String note) {}
