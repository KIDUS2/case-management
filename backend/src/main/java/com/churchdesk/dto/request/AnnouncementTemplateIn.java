package com.churchdesk.dto.request;

import jakarta.validation.constraints.*;

public record AnnouncementTemplateIn(@NotBlank @Size(max = 120) String name, @Size(max = 160) String subjectAm, @Size(max = 160) String subjectEn,
                                     @Size(max = 3000) String bodyAm, @Size(max = 3000) String bodyEn) {}
