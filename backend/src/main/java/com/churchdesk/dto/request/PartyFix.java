package com.churchdesk.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/** Corrects the details of a person who is already in a case (the desk typed something wrong). */
public record PartyFix(@NotBlank @Size(max = 160) String fullName,
                       @NotNull Long churchId,
                       @Size(max = 40) String phone,
                       @jakarta.validation.constraints.Email @Size(max = 120) String email,
                       @Size(max = 5) List<@Size(max = 40) String> extraPhones,
                       @Size(max = 40) String employeeId,
                       @Size(max = 40) String sebekaGubayeNo,
                       @Size(max = 1000) String involvement,
                       @Size(max = 40) String workingStatus,
                       @jakarta.validation.constraints.Pattern(regexp = "AM|EN|") String messageLang) {}
