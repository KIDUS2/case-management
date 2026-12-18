package com.churchdesk.controller;

import java.util.*;
import com.churchdesk.enums.Role;
import com.churchdesk.service.PermissionService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/** What each role may do, with check boxes. Everyone signed in reads it (to draw the right buttons); only the administrator changes it. */
@RestController
@RequestMapping("/api/permissions")
public class PermissionController {
    private static final List<Role> RESOLVERS = List.of(Role.DEPARTMENT, Role.OFFICER);
    private final PermissionService perms;
    public PermissionController(PermissionService perms) { this.perms = perms; }

    @GetMapping @PreAuthorize("isAuthenticated()")
    public Map<String, Map<String, Boolean>> get() {
        Map<String, Boolean> resolve = new LinkedHashMap<>();
        for (Role r : RESOLVERS) resolve.put(r.name(), perms.canResolve(r));
        return Map.of(PermissionService.RESOLVE, resolve);
    }

    @PutMapping @PreAuthorize("hasRole('ADMIN')")
    public Map<String, Map<String, Boolean>> put(@RequestBody Map<String, Map<String, Boolean>> in) throws Exception {
        Map<String, Boolean> resolve = new LinkedHashMap<>();
        Map<String, Boolean> sent = in.getOrDefault(PermissionService.RESOLVE, Map.of());
        for (Role r : RESOLVERS) if (sent.containsKey(r.name())) resolve.put(r.name(), Boolean.TRUE.equals(sent.get(r.name())));
        perms.save(Map.of(PermissionService.RESOLVE, resolve));
        return get();
    }
}
