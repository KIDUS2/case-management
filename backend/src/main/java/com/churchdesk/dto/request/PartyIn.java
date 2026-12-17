package com.churchdesk.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import com.churchdesk.enums.WorkingStatus;

/** One person in a case: who reports it, or who it is about. */
public record PartyIn(@NotBlank @Size(max = 160) String fullName,
                      @NotNull Long churchId,
                      @Size(max = 40) String phone,
                      @jakarta.validation.constraints.Email @Size(max = 120) String email,
                      @NotBlank String workingStatus,
                      @Size(max = 1000) String involvement,
                      @Size(max = 40) String employeeId,
                      @Size(max = 5) List<@Size(max = 40) String> extraPhones,
                      Boolean phoneExempt,
                      @Size(max = 40) String sebekaGubayeNo,
                      /** Optional title code (Ato, Kesis ...) and the name split the way the form collects it. */
                      @Size(max = 40) String title, @Size(max = 80) String firstName, @Size(max = 80) String middleName, @Size(max = 80) String lastName,
                      /** AM or EN: the language of the messages this person receives. Empty keeps the default (Amharic). */
                      @jakarta.validation.constraints.Pattern(regexp = "AM|EN|") String messageLang) {}
