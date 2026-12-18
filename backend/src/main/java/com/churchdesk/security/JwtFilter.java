package com.churchdesk.security;

import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.util.List;
import com.churchdesk.repository.UserRepository;

@Component
public class JwtFilter extends OncePerRequestFilter {
    private final JwtService jwt;
    private final UserRepository users;
    private final com.churchdesk.repository.CaseIssueRepository issues;
    private final com.churchdesk.service.PermissionService perms;

    public JwtFilter(JwtService jwt, UserRepository users, com.churchdesk.repository.CaseIssueRepository issues, com.churchdesk.service.PermissionService perms) { this.jwt = jwt; this.users = users; this.issues = issues; this.perms = perms; }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws ServletException, IOException {
        String h = req.getHeader("Authorization");
        if (h != null && h.startsWith("Bearer ")) {
            try {
                Claims c = jwt.parse(h.substring(7));
                // re-check the account on every request so deactivated users lose access immediately
                var found = users.findByUsername(c.getSubject()).filter(u -> u.isActive());
                if (found.isPresent()) {
                    var u = found.get();
                    // until the person has chosen their own password, only the password change and "who am I" are open
                    String path = req.getRequestURI();
                    if (u.isMustChangePassword() && !path.equals("/api/auth/password") && !path.equals("/api/auth/me")) {
                        res.setStatus(HttpServletResponse.SC_FORBIDDEN);
                        res.setContentType("application/json;charset=UTF-8");
                        res.getWriter().write("{\"message\":\"Please choose your own password first.\"}");
                        return;
                    }
                    // the IT administrator may read cases but never change them (no overlap with the case roles)
                    String m = req.getMethod();
                    boolean write = !(m.equals("GET") || m.equals("HEAD") || m.equals("OPTIONS"));
                    if (write && u.getRole() == com.churchdesk.enums.Role.ADMIN && isCaseWork(path)) {
                        res.setStatus(HttpServletResponse.SC_FORBIDDEN);
                        res.setContentType("application/json;charset=UTF-8");
                        res.getWriter().write("{\"message\":\"The administrator can view cases but cannot change them.\"}");
                        return;
                    }
                    // reception may change a case only while it is still with the desk; after that only the department and Sera Askiyajie can
                    if (write && u.getRole() == com.churchdesk.enums.Role.RECEPTION && receptionLocked(path)) {
                        res.setStatus(HttpServletResponse.SC_FORBIDDEN);
                        res.setContentType("application/json;charset=UTF-8");
                        res.getWriter().write("{\"message\":\"This case has left the reception desk. Only the department and Sera Askiyajie can change it now. You can still see its status.\"}");
                        return;
                    }
                    var dept = u.getDepartment();
                    boolean hrWork = u.isHrAccess() || (dept != null && dept.isHrWork());
                    boolean noticeWork = u.isCanNotice() || (dept != null && dept.isNoticeWork());
                    // what the administrator switched off for this role, page by page (Settings, Who sees what)
                    String off = perms.blockedReason(u.getRole(), hrWork, path, m);
                    if (off != null) {
                        res.setStatus(HttpServletResponse.SC_FORBIDDEN);
                        res.setContentType("application/json;charset=UTF-8");
                        res.getWriter().write("{\"message\":\"" + off + "\"}");
                        return;
                    }
                    java.util.List<SimpleGrantedAuthority> auths = new java.util.ArrayList<>();
                    auths.add(new SimpleGrantedAuthority("ROLE_" + u.getRole().name()));
                    if (hrWork && u.getRole() != com.churchdesk.enums.Role.HR) auths.add(new SimpleGrantedAuthority("ROLE_HR"));
                    if (dept != null && dept.isCanRegister() && u.getRole() == com.churchdesk.enums.Role.DEPARTMENT) auths.add(new SimpleGrantedAuthority("ROLE_REGISTER"));
                    if (dept != null && (dept.isAnnounceWork() || dept.isAnnounceSend())) auths.add(new SimpleGrantedAuthority("ROLE_ANNOUNCE"));
                    if (dept != null && dept.isAnnounceSend()) auths.add(new SimpleGrantedAuthority("ROLE_ANNOUNCESEND"));
                    if (noticeWork) auths.add(new SimpleGrantedAuthority("ROLE_NOTICES"));
                    if (u.isCanNotice() || (dept != null && dept.isBulkWork())) auths.add(new SimpleGrantedAuthority("ROLE_BULKSMS"));
                    if (u.isCanNotice() || (dept != null && dept.isLogWork())) auths.add(new SimpleGrantedAuthority("ROLE_MSGLOG"));
                    var auth = new UsernamePasswordAuthenticationToken(u.getUsername(), null, auths);
                    SecurityContextHolder.getContext().setAuthentication(auth);
                }
            } catch (Exception ignored) { /* invalid or expired token: stay unauthenticated */ }
        }
        chain.doFilter(req, res);
    }

    /** Case work = anything under /api/cases or the department inbox or appointments, except case-access control and appointment settings. */
    private static boolean isCaseWork(String path) {
        if (path.startsWith("/api/cases")) return !path.contains("/access");
        if (path.startsWith("/api/inbox")) return true;
        if (path.startsWith("/api/files/") || path.startsWith("/api/investigations") || path.startsWith("/api/subcity-referrals") || path.startsWith("/api/charity")) return true;
        if (path.startsWith("/api/appointments")) return !path.startsWith("/api/appointments/settings");
        return false;
    }

    private static final java.util.regex.Pattern ISSUE_PATH = java.util.regex.Pattern.compile("^/api/cases/(\\d+)/issues/(\\d+)(/.*)?$");
    private static final java.util.regex.Pattern CASE_PATH = java.util.regex.Pattern.compile("^/api/cases/(\\d+)(/.*)?$");

    /** True when this change is on a case (or issue) that has already left the reception desk. */
    private boolean receptionLocked(String path) {
        var im = ISSUE_PATH.matcher(path);
        if (im.matches()) return issues.issueLeftDesk(Long.valueOf(im.group(2))) > 0;
        var cm = CASE_PATH.matcher(path);
        if (!cm.matches()) return false;
        String rest = cm.group(2) == null ? "" : cm.group(2);
        if (rest.equals("/arrived") || rest.startsWith("/sms")) return false;   // marking Arrived and resending the case number stay open
        return issues.countLeftDesk(Long.valueOf(cm.group(1))) > 0;
    }
}
