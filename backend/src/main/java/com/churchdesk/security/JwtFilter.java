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

    public JwtFilter(JwtService jwt, UserRepository users) { this.jwt = jwt; this.users = users; }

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
                    var auth = new UsernamePasswordAuthenticationToken(u.getUsername(), null,
                            List.of(new SimpleGrantedAuthority("ROLE_" + u.getRole().name())));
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
        if (path.startsWith("/api/appointments")) return !path.startsWith("/api/appointments/settings");
        return false;
    }
}
