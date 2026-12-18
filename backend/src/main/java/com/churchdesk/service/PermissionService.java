package com.churchdesk.service;

import java.util.HashMap;
import java.util.Map;
import com.churchdesk.controller.RoutingController;
import com.churchdesk.enums.Role;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

/**
 * What a role may DO, as the administrator set it with check boxes. A choice the administrator saved wins;
 * where nothing was saved, the usual rule applies (the caller gives it as the default).
 */
@Service
public class PermissionService {
    public static final String KEY = "access.permissions";
    public static final String RESOLVE = "resolve";
    private final SettingService settings;
    private final ObjectMapper json = new ObjectMapper();

    public PermissionService(SettingService settings) { this.settings = settings; }

    public Map<String, Map<String, Boolean>> saved() {
        try { return json.readValue(settings.get(KEY, "{}"), new TypeReference<Map<String, Map<String, Boolean>>>() {}); }
        catch (Exception e) { return new HashMap<>(); }
    }

    public boolean can(Role role, String action, boolean usual) {
        Boolean b = saved().getOrDefault(action, Map.of()).get(role.name());
        return b != null ? b : usual;
    }

    /** While Sera Askiyajie decides every case, departments and officers do not finish cases unless the administrator says so. */
    public boolean canResolve(Role role) {
        boolean seraFinal = !"false".equals(settings.get(RoutingController.SERA_FINAL, "true"));
        return can(role, RESOLVE, !seraFinal);
    }

    // ---- pages the administrator opened to a role that does not have them by default (only safe, read-only pages) ----

    public static final String GRANT_KEY = "access.grantedPages";
    public static final java.util.Set<String> GRANTABLE = java.util.Set.of("announce");

    public Map<String, java.util.List<String>> grants() {
        try { return json.readValue(settings.get(GRANT_KEY, "{}"), new TypeReference<Map<String, java.util.List<String>>>() {}); }
        catch (Exception e) { return new HashMap<>(); }
    }

    public boolean pageGranted(Role role, String page) { return grants().getOrDefault(role.name(), java.util.List.of()).contains(page); }

    public Map<String, java.util.List<String>> saveGrants(Map<String, java.util.List<String>> in) throws Exception {
        Map<String, java.util.List<String>> clean = new java.util.TreeMap<>();
        for (Map.Entry<String, java.util.List<String>> e : in.entrySet()) {
            Role r;
            try { r = Role.valueOf(e.getKey()); } catch (IllegalArgumentException x) { continue; }
            if (r == Role.ADMIN) continue;
            java.util.List<String> keys = new java.util.ArrayList<>();
            for (String k : e.getValue() == null ? java.util.List.<String>of() : e.getValue()) if (GRANTABLE.contains(k) && !keys.contains(k)) keys.add(k);
            if (!keys.isEmpty()) clean.put(r.name(), keys);
        }
        settings.put(GRANT_KEY, json.writeValueAsString(clean));
        return clean;
    }

    public void save(Map<String, Map<String, Boolean>> all) throws Exception { settings.put(KEY, json.writeValueAsString(all)); }
}
