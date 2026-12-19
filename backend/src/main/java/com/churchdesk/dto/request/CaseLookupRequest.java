package com.churchdesk.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** The public "check my case" steps. The contact is the email or phone number registered on the case. */
public final class CaseLookupRequest {
    private CaseLookupRequest() {}

    public record AskCode(@NotBlank @Size(max = 12) String code, @NotBlank @Size(max = 120) String contact) {}

    public record Verify(@NotBlank @Size(max = 12) String code, @NotBlank @Size(max = 120) String contact,
                         @NotBlank @Pattern(regexp = "\\d{6}", message = "The code has 6 digits") String otp) {}

    public record TelegramCode(@NotBlank @Size(max = 12) String code) {}

    public record View(@NotBlank @Size(max = 2000) String token) {}
}
