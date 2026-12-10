package com.example.nirogi.auth.serviceImpl;


import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.example.nirogi.auth.dto.AuthResponseDTO;
import com.example.nirogi.auth.dto.LoginRequestDTO;
import com.example.nirogi.auth.enums.CookieName;
import com.example.nirogi.auth.security.AuthUserPrincipal;
import com.example.nirogi.common.exception.ResourceNotFoundException;
import com.example.nirogi.auth.security.JwtService;
import com.example.nirogi.auth.service.AuthService;
import com.example.nirogi.auth.service.SessionService;
import com.example.nirogi.masterdata.entity.District;
import com.example.nirogi.masterdata.entity.Facility;
import com.example.nirogi.masterdata.repository.DistrictRepository;
import com.example.nirogi.masterdata.repository.FacilityRepository;
import com.example.nirogi.auth.util.SecurityUtil;
import com.example.nirogi.user.entity.User;
import com.example.nirogi.user.repository.UserRepository;

import javax.servlet.http.Cookie;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

@Service
public class AuthServiceImpl implements AuthService {

    private final UserRepository userRepository;
    private final DistrictRepository districtRepository;
    private final FacilityRepository facilityRepository;
    private final SessionService sessionService;
    private final JwtService jwtService;
    private final PasswordEncoder encoder;

    /** true = HTTPS only (prod); false = HTTP-safe (dev/staging). */
    @Value("${app.cookie.secure:false}")
    private boolean cookieSecure;

    public AuthServiceImpl(
            UserRepository userRepository,
            DistrictRepository districtRepository,
            FacilityRepository facilityRepository,
            SessionService sessionService,
            JwtService jwtService,
            PasswordEncoder encoder
    ) {
        this.userRepository = userRepository;
        this.districtRepository = districtRepository;
        this.facilityRepository = facilityRepository;
        this.sessionService = sessionService;
        this.jwtService = jwtService;
        this.encoder = encoder;
    }

    @Override
    public AuthResponseDTO login(
            LoginRequestDTO request,
            HttpServletRequest httpRequest,
            HttpServletResponse response
    ) {

        User user = userRepository
                .findByUsername(request.getUsername())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid username or password"));

        if (!encoder.matches(
                request.getPassword(),
                user.getPasswordHash()
        )) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid username or password");
        }

        String token = jwtService.generateToken(user);

        sessionService.createSession(user, token, httpRequest);

        Cookie cookie = new Cookie(
                CookieName.JWT_TOKEN.name(),
                token
        );

        cookie.setHttpOnly(true);
        cookie.setSecure(cookieSecure);   // false on HTTP, true on HTTPS (prod)
        cookie.setPath("/");
        cookie.setMaxAge(86400);

        response.addCookie(cookie);

        return toResponse(user);
    }

    @Override
    public void logout(
            HttpServletRequest request,
            HttpServletResponse response
    ) {

        String token = jwtService.extractToken(request);

        if (token != null) {
            sessionService.invalidateSession(token);
        }

        SecurityContextHolder.clearContext();

        Cookie cookie = new Cookie(CookieName.JWT_TOKEN.name(), null);
        cookie.setHttpOnly(true);
        cookie.setSecure(cookieSecure);   // must match the flag used at login
        cookie.setPath("/");
        cookie.setMaxAge(0);

        response.addCookie(cookie);
    }

    @Override
    public AuthResponseDTO getCurrentUser() {

        // JwtFilter stores an AuthUserPrincipal in the SecurityContext.
        // Retrieve the username from it, then load the full User for the DTO fields.
        Object raw = SecurityContextHolder.getContext()
                .getAuthentication()
                .getPrincipal();

        String username;
        if (raw instanceof AuthUserPrincipal) {
            username = ((AuthUserPrincipal) raw).getUsername();
        } else if (raw instanceof User) {
            // Legacy fallback (should not occur once JwtFilter is the only filter)
            username = ((User) raw).getUsername();
        } else {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Unexpected principal type: " + raw.getClass().getName());
        }

        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException("User", username));

        return toResponse(user);
    }

    /** Resolves districtName/facilityName from the master tables for the "Live operations" scope label. */
    private AuthResponseDTO toResponse(User user) {
        String districtName = user.getDistrictId() == null ? null :
                districtRepository.findById(user.getDistrictId()).map(District::getName).orElse(null);
        String facilityName = user.getFacilityId() == null ? null :
                facilityRepository.findById(user.getFacilityId()).map(Facility::getName).orElse(null);
        // FIX BUG 1: Use SecurityUtil.getCurrentUserId() instead of jwtService.getAuthenticatedUser()
        // SecurityUtil correctly handles AuthUserPrincipal, not User entity
        Long userId = SecurityUtil.getCurrentUserId();
        
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));

        return new AuthResponseDTO(
                user.getUsername(),
                user.getRole(),
                user.getFirstName(),
                user.getLastName(),
                user.getDistrictId(),
                user.getFacilityId(),
                districtName,
                facilityName
        );
    }
}
