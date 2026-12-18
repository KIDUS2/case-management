package com.churchdesk.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.Map;
import com.churchdesk.security.CurrentUser;
import com.churchdesk.service.TelegramService;

/** Telegram: the private link of a case, the setup check, and the address Telegram calls with what people write to the bot. */
@RestController
@RequestMapping("/api")
public class TelegramController {
    private static final String STAFF = "hasAnyRole('ADMIN','OFFICER','RECEPTION','SERA_ASKIYAJIE','PAPAS')";
    private final TelegramService telegram;
    private final CurrentUser current;

    public TelegramController(TelegramService telegram, CurrentUser current) { this.telegram = telegram; this.current = current; }

    /** Telegram calls this. The secret in the address is the only thing that lets a request in. */
    @PostMapping("/public/telegram/{secret}")
    public ResponseEntity<Void> webhook(@PathVariable String secret, @RequestBody String body) {
        if (!telegram.secretOk(secret)) return ResponseEntity.notFound().build();
        telegram.handle(body);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/cases/{id}/telegram") @PreAuthorize(STAFF)
    public TelegramService.Link link(@PathVariable Long id, Authentication auth) { return telegram.link(id, current.get(auth)); }

    @GetMapping("/telegram/status") @PreAuthorize("hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS')")
    public TelegramService.Status status() { return telegram.status(); }

    @PostMapping("/telegram/connect") @PreAuthorize("hasRole('ADMIN')")
    public Map<String, String> connect() { return Map.of("message", telegram.connect()); }
}
