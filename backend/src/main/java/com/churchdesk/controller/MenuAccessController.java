package com.churchdesk.controller;

import java.util.*;
import com.churchdesk.enums.Role;
import com.churchdesk.service.SettingService;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Which pages each role does NOT see in the menu. Only the administrator changes it; everyone signed in reads it to draw their menu. */
@RestController
@RequestMapping("/api/menu-access")
public class MenuAccessController {
    public static final String KEY = "access.hiddenPages";
    private final SettingService settings;
    private final ObjectMapper json = new ObjectMapper();
    public MenuAccessController(SettingService settings) { this.settings = settings; }

    @GetMapping @PreAuthorize("isAuthenticated()")
    public Map<String, List<String>> get() {
        try { return json.readValue(settings.get(KEY, "{}"), new TypeReference<Map<String, List<String>>>() {}); }
        catch (Exception e) { return Map.of(); }
    }

    @PutMapping @PreAuthorize("hasRole('ADMIN')")
    public Map<String, List<String>> put(@RequestBody Map<String, List<String>> in) throws Exception {
        Map<String, List<String>> clean = new TreeMap<>();
        for (Map.Entry<String, List<String>> e : in.entrySet()) {
            Role r;
            try { r = Role.valueOf(e.getKey()); } catch (IllegalArgumentException x) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown role"); }
            if (r == Role.ADMIN) continue; // the administrator always sees everything, so nobody can be locked out of Settings
            List<String> keys = new ArrayList<>();
            for (String k : e.getValue() == null ? List.<String>of() : e.getValue()) {
                if (k == null || !k.matches("[a-z]{2,20}") || k.equals("account")) continue; // everyone keeps "My account"
                if (!keys.contains(k)) keys.add(k);
            }
            if (!keys.isEmpty()) clean.put(r.name(), keys);
        }
        settings.put(KEY, json.writeValueAsString(clean));
        return clean;
    }
}
