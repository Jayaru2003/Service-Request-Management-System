package com.visionroot.servicerequest.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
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

    private static void authenticate(CurrentUser user) {
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(
                user, null, AuthorityUtils.createAuthorityList("ROLE_" + user.role())));
        SecurityContextHolder.setContext(context);
    }
}
