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

    public void save(Map<String, Map<String, Boolean>> all) throws Exception { settings.put(KEY, json.writeValueAsString(all)); }
}
