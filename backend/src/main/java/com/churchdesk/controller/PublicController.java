package com.churchdesk.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import com.churchdesk.dto.request.CaseLookupRequest;
import com.churchdesk.dto.response.PublicCaseStatus;
import com.churchdesk.service.PublicStatusService;

/** Open to everyone (no sign-in): the person who brought a case checks how it is going, after a one-time code. */
@RestController
@RequestMapping("/api/public")
public class PublicController {
    private final PublicStatusService status;
    public PublicController(PublicStatusService status) { this.status = status; }

    /** Step 1: case number + the email or phone on the case. A code is sent to that contact. */
    @PostMapping("/status/code")
    public PublicCaseStatus.CodeSent code(@Valid @RequestBody CaseLookupRequest.AskCode r, HttpServletRequest req) {
        return status.askCode(r.code(), r.contact(), who(req));
    }

    /** Step 1, other way: the person got no text or email. The code goes to the Telegram they linked at the office. */
    @PostMapping("/status/telegram-code")
    public PublicCaseStatus.CodeSent telegramCode(@Valid @RequestBody CaseLookupRequest.TelegramCode r, HttpServletRequest req) {
        return status.askTelegramCode(r.code(), who(req));
    }

    /** Step 2: the code. Shows the case, and gives a pass to look again until the time (a setting) is over. */
    @PostMapping("/status/verify")
    public PublicCaseStatus.Verified verify(@Valid @RequestBody CaseLookupRequest.Verify r, HttpServletRequest req) {
        return status.verify(r.code(), r.contact(), r.otp(), who(req));
    }

    /** Step 3: refresh the case with the pass; answers 401 when the time is over. */
    @PostMapping("/status/view")
    public PublicCaseStatus.Verified view(@Valid @RequestBody CaseLookupRequest.View r) { return status.view(r.token()); }

    private static String who(HttpServletRequest req) {
        String fwd = req.getHeader("X-Forwarded-For");
        return fwd != null && !fwd.isBlank() ? fwd.split(",")[0].trim() : req.getRemoteAddr();
    }
}
