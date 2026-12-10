package com.example.nirogi.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.config.annotation.PathMatchConfigurer;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.util.pattern.PathPatternParser;

/**
 * Registers the {@code /api/v1} path prefix for every {@link RestController}
 * in the application without touching individual controller mappings and
 * without relying on {@code server.servlet.context-path} (which would break
 * static-file serving for the Angular SPA).
 *
 * <p>Result:
 * <ul>
 *   <li>Angular bundle  → {@code http://host/} (served from {@code resources/static})</li>
 *   <li>REST endpoints  → {@code http://host/api/v1/...}</li>
 * </ul>
 */
@Configuration
public class WebMvcConfig implements WebMvcConfigurer {

    @Override
    public void configurePathMatch(PathMatchConfigurer configurer) {
        configurer.addPathPrefix(
                "/api/v1",
                clazz -> clazz.isAnnotationPresent(RestController.class)
        );
    }
}
