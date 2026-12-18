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
    private final com.churchdesk.service.AudienceService audience;
    public BulkSmsController(SmsService sms, com.churchdesk.service.AudienceService audience) { this.sms = sms; this.audience = audience; }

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

    public record AudienceIn(String kind, Long churchId, String subCity, java.util.List<Long> personIds) {
        com.churchdesk.service.AudienceService.Spec spec() { return new com.churchdesk.service.AudienceService.Spec(kind, churchId, subCity, personIds); }
    }
    public record AudienceSend(String channel, String subject, @Size(max = 5000) String text, Integer page, AudienceIn to) {}

    /** How many serving employees a group holds, and how many of them can be reached. */
    @PostMapping("/audience/count")
    public com.churchdesk.service.AudienceService.Count count(@RequestBody AudienceIn in) { return audience.count(in.spec()); }

    /** Send one page (100 people) of a group. Call again with the next page until all pages are done. */
    @PostMapping("/audience/send")
    public com.churchdesk.service.AudienceService.PageResult sendAudience(@RequestBody AudienceSend r, Authentication auth) {
        if (r.to() == null) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Choose who gets the message");
        String ch = "EMAIL".equals(r.channel()) ? "EMAIL" : "SMS";
        if ("SMS".equals(ch) && r.text() != null && r.text().length() > 480) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "For a group the message may be 480 characters at most, so each name still fits");
        return audience.sendPage(r.to().spec(), ch, r.subject(), r.text(), r.page() == null ? 0 : r.page(), auth.getName());
    }

    @GetMapping("/people")
    public java.util.List<com.churchdesk.service.AudienceService.Person> people(@RequestParam(defaultValue = "") String q) { return audience.people(q); }
}
