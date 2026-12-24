package com.visionroot.servicerequest.config;

import com.visionroot.servicerequest.auth.SessionAuthenticationFilter;
import com.visionroot.servicerequest.auth.SessionCookie;
import com.visionroot.servicerequest.auth.SessionService;
import jakarta.servlet.DispatcherType;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.annotation.web.configurers.CsrfConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

/** Every endpoint needs a login unless it is listed here. */
@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, SessionCookie cookie, SessionService sessions,
            @Qualifier("handlerExceptionResolver") HandlerExceptionResolver errors) throws Exception {
        return http
                .authorizeHttpRequests(requests -> requests
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers(HttpMethod.POST,
                                "/api/auth/login", "/api/auth/logout",
                                "/api/auth/password-reset", "/api/auth/password-reset/confirm").permitAll()
                        .requestMatchers(HttpMethod.GET,
                                "/api/health/**", "/api/docs/**", "/api/swagger-ui/**").permitAll()
                        // Also open to users who still have a temporary password, and therefore no role yet.
                        .requestMatchers("/api/auth/me", "/api/auth/password").authenticated()
                        .requestMatchers("/api/users/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/categories").hasAnyRole("USER", "ADMIN")
                        .requestMatchers("/api/categories/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PATCH, "/api/requests/*/status").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/requests/statistics", "/api/requests/export")
                        .hasRole("ADMIN")
                        .anyRequest().hasAnyRole("USER", "ADMIN"))
                // The client must copy the XSRF-TOKEN cookie into an X-XSRF-TOKEN header, which other sites cannot do.
                .csrf(CsrfConfigurer::spa)
                .addFilterBefore(new SessionAuthenticationFilter(cookie, sessions), AuthorizationFilter.class)
                // Sessions live in our own table, not in the servlet container.
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                // Sends security failures to GlobalExceptionHandler, so they use the standard error format.
                .exceptionHandling(handling -> handling
                        .authenticationEntryPoint((request, response, ex) ->
                                errors.resolveException(request, response, null, ex))
                        .accessDeniedHandler((request, response, ex) ->
                                errors.resolveException(request, response, null, ex)))
                .build();
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
