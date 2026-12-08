package com.churchdesk.dto.request;

import jakarta.validation.constraints.*;
import java.time.LocalDate;

/** audience DATE: every case with a booked appointment on that date. audience CASE: the one case with that code. channel SMS, EMAIL or BOTH, or empty for the settings. */
public record AnnouncementSendIn(@NotBlank @Pattern(regexp = "DATE|CASE") String audience, LocalDate date, @Size(max = 20) String code,
                                 @Size(max = 160) String subjectAm, @Size(max = 160) String subjectEn, @Size(max = 3000) String bodyAm, @Size(max = 3000) String bodyEn,
                                 @Pattern(regexp = "SMS|EMAIL|BOTH|") String channel) {}
