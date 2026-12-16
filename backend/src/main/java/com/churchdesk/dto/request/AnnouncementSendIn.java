package com.churchdesk.dto.request;

import jakarta.validation.constraints.*;
import java.time.LocalDate;

/** audience DATE: every case with a booked appointment on that date. audience CASE: the one case with that code. audience CASES: several case codes (code holds them, separated by commas or spaces). audience ALL: every case that is not resolved yet. channel SMS, EMAIL or BOTH, or empty for the settings. */
public record AnnouncementSendIn(@NotBlank @Pattern(regexp = "DATE|CASE|CASES|ALL") String audience, LocalDate date, @Size(max = 800) String code,
                                 @Size(max = 160) String subjectAm, @Size(max = 160) String subjectEn, @Size(max = 3000) String bodyAm, @Size(max = 3000) String bodyEn,
                                 @Pattern(regexp = "SMS|EMAIL|BOTH|") String channel,
                                 /** Send later: the day, and the time of day (HH:mm, default 08:00, Addis Ababa time). Empty means send now. */
                                 LocalDate sendOn, @Pattern(regexp = "\\d{2}:\\d{2}|") String sendTime) {}
