package com.example.nirogi.auth.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableGlobalMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

/**
 * Component-based security configuration (Spring Security 5.7+ style).
 *
 * <p>Migrated from the deprecated {@code WebSecurityConfigurerAdapter} to a
 * {@link SecurityFilterChain} bean. Behavior is preserved: stateless JWT auth,
 * CSRF disabled (token-based, not cookie-session CSRF), public login + swagger.</p>
 *
 * <p>Two hardening changes:
 * <ul>
 *   <li>An explicit, allow-listed {@link CorsConfigurationSource} replaces the
 *       contradictory {@code @CrossOrigin("*")} + credentials setup (the wildcard
 *       origin is invalid when credentials/cookies are sent).</li>
 *   <li>{@code /actuator/health} and {@code /actuator/info} are public so load
 *       balancers / probes can reach them.</li>
 * </ul>
 */
@Configuration
@EnableWebSecurity
@EnableGlobalMethodSecurity(prePostEnabled = true)
public class SecurityConfig {

    private final JwtFilter jwtFilter;

    public SecurityConfig(JwtFilter jwtFilter) {
        this.jwtFilter = jwtFilter;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .cors(Customizer.withDefaults())
                .csrf(csrf -> csrf.disable())
                .sessionManagement(management -> management
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeRequests(requests -> requests
                        .antMatchers(
                                // REST endpoints that don't require a token
                                "/api/v1/auth/login",
                                "/api/v1/public/**",
                                // Swagger UI (no context path)
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/v3/api-docs/**",
                                // Spring Boot Actuator probes
                                "/actuator/health",
                                "/actuator/health/**",
                                "/actuator/info",
                                // Angular SPA — allow the browser to load the
                                // app shell for any non-API route
                                "/",
                                "/index.html",
                                "/*.js",
                                "/*.css",
                                "/*.ico",
                                "/assets/**",
                                "/img/**"
                        ).permitAll()
                        .anyRequest().authenticated())
                .addFilterBefore(
                        jwtFilter,
                        UsernamePasswordAuthenticationFilter.class
                );

        return http.build();
    }

    /**
     * Allow-listed CORS. Origins come from {@code app.cors.allowed-origins}
     * (comma-separated); credentials are enabled, so origins MUST be explicit
     * (a wildcard "*" is not permitted with credentials).
     */
    @Bean
    public CorsConfigurationSource corsConfigurationSource(
            @Value("${app.cors.allowed-origins:http://localhost:4200}") String allowedOrigins) {

        CorsConfiguration config = new CorsConfiguration();
        List<String> origins = splitCsv(allowedOrigins);
        if (origins.contains("*")) {
            config.setAllowedOriginPatterns(origins);
        } else {
            config.setAllowedOrigins(origins);
        }
        config.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(Arrays.asList("*"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    private static List<String> splitCsv(String csv) {
        String[] parts = csv.split(",");
        for (int i = 0; i < parts.length; i++) {
            parts[i] = parts[i].trim();
        }
        return Arrays.asList(parts);
    }
}
