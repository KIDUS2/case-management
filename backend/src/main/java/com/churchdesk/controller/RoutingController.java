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
    /** While on, Sera Askiyajie decides every case: new issues go to her, departments prepare the work, nobody passes an issue to Papas. */
    public static final String SERA_FINAL = "workflow.seraFinal";
    private final SettingService settings;
    public RoutingController(SettingService settings) { this.settings = settings; }

    @GetMapping @PreAuthorize("isAuthenticated()")
    public Map<String, Boolean> get() {
        return Map.of("receptionDirect", !"false".equals(settings.get(KEY, "true")), "seraFinal", !"false".equals(settings.get(SERA_FINAL, "true")));
    }

    public record In(Boolean receptionDirect, Boolean seraFinal) {}
    @PutMapping @PreAuthorize("hasAnyRole('ADMIN','SERA_ASKIYAJIE','PAPAS')")
    public Map<String, Boolean> put(@RequestBody In in) {
        if (in.receptionDirect() != null) settings.put(KEY, in.receptionDirect() ? "true" : "false");
        if (in.seraFinal() != null) settings.put(SERA_FINAL, in.seraFinal() ? "true" : "false");
        return get();
    }
}
