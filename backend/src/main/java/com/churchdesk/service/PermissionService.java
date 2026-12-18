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
    public static final String FORWARD = "forward";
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
        if (role == Role.DEPARTMENT) return true;   // a department always finishes the issues sent to it (with a document attached)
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


    // ---- page by page rules: what each role may do on each page (view, create, change, delete) ----
    // The administrator switches actions OFF for a role. Nothing saved means the built-in rules apply unchanged.

    public static final String RULES_KEY = "access.rules";
    public static final java.util.List<String> ACTIONS = java.util.List.of("view", "create", "change", "delete");
    /** page key (same as the menu key in the app) to the server paths that belong to the page */
    public static final java.util.Map<String, java.util.List<String>> RESOURCES = new java.util.LinkedHashMap<>();
    static {
        RESOURCES.put("cases", java.util.List.of("/api/cases", "/api/files", "/api/investigations", "/api/subcity-referrals"));
        RESOURCES.put("inbox", java.util.List.of("/api/inbox"));
        RESOURCES.put("queue", java.util.List.of("/api/appointments"));
        RESOURCES.put("announce", java.util.List.of("/api/announcements"));
        RESOURCES.put("notices", java.util.List.of("/api/notices"));
        RESOURCES.put("msglog", java.util.List.of("/api/message-log"));
        RESOURCES.put("hr", java.util.List.of("/api/employees", "/api/workforce", "/api/transfers", "/api/vacancies"));
        RESOURCES.put("contributions", java.util.List.of("/api/contributions"));
        RESOURCES.put("cashier", java.util.List.of("/api/idcard"));
        RESOURCES.put("charity", java.util.List.of("/api/charity"));
        RESOURCES.put("churches", java.util.List.of("/api/churches"));
        RESOURCES.put("departments", java.util.List.of("/api/departments"));
        RESOURCES.put("users", java.util.List.of("/api/users"));
        RESOURCES.put("audit", java.util.List.of("/api/audit"));
    }

    private volatile java.util.Map<String, java.util.Map<String, java.util.List<String>>> rulesCache;
    private volatile long rulesAt;

    /** role to page to the actions that are switched OFF; read from the database at most every 10 seconds */
    public java.util.Map<String, java.util.Map<String, java.util.List<String>>> rules() {
        long now = System.currentTimeMillis();
        var c = rulesCache;
        if (c != null && now - rulesAt < 10_000) return c;
        try { c = json.readValue(settings.get(RULES_KEY, "{}"), new TypeReference<java.util.Map<String, java.util.Map<String, java.util.List<String>>>>() {}); }
        catch (Exception e) { c = new HashMap<>(); }
        rulesCache = c; rulesAt = now;
        return c;
    }

    public java.util.Map<String, java.util.Map<String, java.util.List<String>>> saveRules(java.util.Map<String, java.util.Map<String, java.util.List<String>>> in) throws Exception {
        java.util.Map<String, java.util.Map<String, java.util.List<String>>> clean = new java.util.TreeMap<>();
        for (var e : in.entrySet()) {
            Role r;
            try { r = Role.valueOf(e.getKey()); } catch (IllegalArgumentException x) { continue; }
            if (r == Role.ADMIN || e.getValue() == null) continue;
            java.util.Map<String, java.util.List<String>> pages = new java.util.TreeMap<>();
            for (var pe : e.getValue().entrySet()) {
                if (!RESOURCES.containsKey(pe.getKey()) || pe.getValue() == null) continue;
                java.util.List<String> off = new java.util.ArrayList<>();
                for (String a : ACTIONS) if (pe.getValue().contains(a)) off.add(a);
                if (!off.isEmpty()) pages.put(pe.getKey(), off);
            }
            if (!pages.isEmpty()) clean.put(r.name(), pages);
        }
        settings.put(RULES_KEY, json.writeValueAsString(clean));
        rulesCache = clean; rulesAt = System.currentTimeMillis();
        return clean;
    }

    /** The message to show when the administrator has switched this action off for the role; null when it is allowed. */
    public String blockedReason(Role role, boolean hrAccess, String path, String method) {
        if (role == Role.ADMIN || !path.startsWith("/api/")) return null;
        var mine = rules();
        if (mine.isEmpty()) return null;
        for (var e : RESOURCES.entrySet()) {
            for (String prefix : e.getValue()) {
                boolean hit = path.equals(prefix) || path.startsWith(prefix + "/");
                if (!hit) continue;
                Role as = ("hr".equals(e.getKey()) && hrAccess && role != Role.HR) ? Role.HR : role;
                var off = mine.getOrDefault(as.name(), java.util.Map.of()).get(e.getKey());
                if (off == null) return null;
                String action;
                if (method.equals("GET") || method.equals("HEAD")) action = "view";
                else if (method.equals("DELETE")) action = "delete";
                else if (method.equals("POST") && (path.equals(prefix) || path.equals(prefix + "/"))) action = "create";
                else action = "change";
                return off.contains(action) ? "The administrator has not allowed your role to " + action + " here." : null;
            }
        }
        return null;
    }

    public void save(Map<String, Map<String, Boolean>> all) throws Exception { settings.put(KEY, json.writeValueAsString(all)); }
}
