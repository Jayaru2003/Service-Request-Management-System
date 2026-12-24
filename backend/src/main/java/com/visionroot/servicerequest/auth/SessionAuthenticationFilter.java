package com.visionroot.servicerequest.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Logs the request in when it carries a valid session cookie. Not a Spring bean, because Spring Boot would then
 * also run it outside the security filter chain.
 */
public class SessionAuthenticationFilter extends OncePerRequestFilter {

    private final SessionCookie cookie;
    private final SessionService sessions;

    public SessionAuthenticationFilter(SessionCookie cookie, SessionService sessions) {
        this.cookie = cookie;
        this.sessions = sessions;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        cookie.read(request).flatMap(sessions::findUser).ifPresent(SessionAuthenticationFilter::authenticate);
        chain.doFilter(request, response);
    }

    /** Without a role, SecurityConfig allows only changing the password, reading the profile and logging out. */
    private static List<GrantedAuthority> authorities(CurrentUser user) {
        return user.mustChangePassword() ? List.of() : AuthorityUtils.createAuthorityList("ROLE_" + user.role());
    }

    private static void authenticate(CurrentUser user) {
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(
                user, null, authorities(user)));
        SecurityContextHolder.setContext(context);
    }
}
