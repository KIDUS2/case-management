package com.churchdesk.dto.request;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

/** requesterType: CHURCH (churchId required), DIOCESE, ORGANISATION or PERSON (requesterName required). helpForm: MONEY, IN_KIND or BOTH. */
public record CharityRequestIn(@NotBlank @Size(max = 14) String requesterType, Long churchId, @Size(max = 160) String requesterName,
                               @Size(max = 40) String requesterPhone, @Size(max = 160) String requesterEmail,
                               @NotBlank @Size(max = 40) String requestType, @NotBlank @Size(max = 8) String helpForm,
                               @NotBlank @Size(max = 4000) String details, @Size(max = 4000) String items,
                               @DecimalMin("0") @Digits(integer = 12, fraction = 2) BigDecimal amount) {}
