package com.example.nirogi.config;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Catch-all controller that forwards Angular client-side routes to
 * {@code index.html} so the Angular router can render the correct page.
 *
 * <p>How priority works (Spring MVC handler mapping order):
 * <ol>
 *   <li>{@code @RestController} mappings ({@code /api/v1/**}) — registered
 *       first, always win over this catch-all.</li>
 *   <li>Static resources from {@code resources/static} (e.g. {@code *.js},
 *       {@code *.css}, {@code *.ico}) — served by
 *       {@code ResourceHttpRequestHandler}.</li>
 *   <li>This controller — only fires for paths with no file extension that
 *       weren't matched above, i.e. Angular routes like {@code /dashboard}.</li>
 * </ol>
 *
 * <p>Requires {@code spring.mvc.pathmatch.matching-strategy=ant_path_matcher}
 * because the new {@code PathPatternParser} forbids {@code **} before a
 * {@code {variable}} segment.
 */
@Controller
public class SpaController {

    @GetMapping(value = {"/{path:[^\\.]*}", "/**/{path:[^\\.]*}"})
    public String spa() {
        return "forward:/index.html";
    }
}
