package com.churchdesk.dto.request;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record CharityRequestIn(@NotNull Long churchId, @NotBlank @Size(max = 40) String requestType, @NotBlank @Size(max = 4000) String details,
                               @DecimalMin("0") @Digits(integer = 12, fraction = 2) BigDecimal amount) {}
