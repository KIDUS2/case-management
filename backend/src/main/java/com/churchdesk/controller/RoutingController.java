package com.churchdesk.controller;

import com.churchdesk.service.SettingService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

/** Who sends a new issue to a department: the reception desk itself, or Sera Askiyajie. */
@RestController
@RequestMapping("/api/case-routing")
public class RoutingController {
    public static final String KEY = "routing.receptionDirect";
    private final SettingService settings;
    public RoutingController(SettingService settings) { this.settings = settings; }

    @GetMapping @PreAuthorize("isAuthenticated()")
    public Map<String, Boolean> get() { return Map.of("receptionDirect", !"false".equals(settings.get(KEY, "true"))); }

    public record In(boolean receptionDirect) {}
    @PutMapping @PreAuthorize("hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS')")
    public Map<String, Boolean> put(@RequestBody In in) { settings.put(KEY, in.receptionDirect() ? "true" : "false"); return get(); }
}
