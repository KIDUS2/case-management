package com.churchdesk.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import com.churchdesk.service.SmsService;

/** One text message to many typed phone numbers (people who are not in the system). For Public Relations and the senior roles. */
@RestController
@RequestMapping("/api/bulk-sms")
@PreAuthorize("hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS','BULKSMS')")
public class BulkSmsController {
    private final SmsService sms;
    public BulkSmsController(SmsService sms) { this.sms = sms; }

    public record BulkRequest(@NotBlank @Size(max = 20000) String numbers, @NotBlank @Size(max = 600) String text) {}

    @PostMapping
    public SmsService.BulkResult send(@Valid @RequestBody BulkRequest r, Authentication auth) {
        return sms.sendBulk(r.numbers(), r.text(), auth.getName());
    }

    public record EachRequest(@jakarta.validation.constraints.NotEmpty @Size(max = 200) java.util.List<SmsService.Each> items) {}

    /** A different message for each number. */
    @PostMapping("/each")
    public SmsService.BulkResult sendEach(@Valid @RequestBody EachRequest r, Authentication auth) {
        return sms.sendEach(r.items(), auth.getName());
    }

    public record EmailRequest(@NotBlank @Size(max = 150) String subject, @jakarta.validation.constraints.NotEmpty @Size(max = 200) java.util.List<SmsService.EmailEach> items) {}

    /** The same message (or one of its own) by email. */
    @PostMapping("/email")
    public SmsService.BulkResult email(@Valid @RequestBody EmailRequest r, Authentication auth) {
        return sms.sendEmails(r.subject(), r.items(), auth.getName());
    }
}
