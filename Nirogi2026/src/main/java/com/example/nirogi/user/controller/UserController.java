package com.example.nirogi.user.controller;


import com.example.nirogi.auth.util.SecurityUtil;
import com.example.nirogi.common.dto.PageResponseDTO;
import com.example.nirogi.user.dto.CreateUserRequestDTO;
import com.example.nirogi.user.dto.UserResponseDTO;
import com.example.nirogi.user.service.UserService;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import javax.validation.Valid;

@RestController
@RequestMapping("/users")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('SUPERADMIN','ADMIN')")
public class UserController {

    private final UserService service;

    @GetMapping
    public PageResponseDTO<UserResponseDTO> getUsers(
            @RequestParam(required = false) String role,
            @RequestParam(required = false) Boolean isActive,
            @RequestParam(required = false) Long districtId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size
    ) {
        // Service resolves district scope: SUPERADMIN uses request param, ADMIN is auto-scoped to own district
        return service.getUsers(role, isActive, districtId, PageRequest.of(page, size, Sort.by("firstName")));
    }

    @PostMapping
    public UserResponseDTO createUser(
            @Valid
            @RequestBody
            CreateUserRequestDTO request
    ) {
        Long creatorId = SecurityUtil.getCurrentUserId();
        return service.createUser(request, creatorId);

        // FIX BUG 2: Use SecurityUtil.getCurrentUserId() instead of hardcoded 1L
        // This ensures the actual logged-in user is recorded as the creator
        Long creatorId = SecurityUtil.getCurrentUserId();

        return service.createUser(
                request,
                creatorId
        );
    }

    @PatchMapping("/{userId}/disable")
    public void disableUser(@PathVariable Long userId) {
        service.disableUser(userId);
    }

    @PatchMapping("/{userId}/enable")
    public void enableUser(@PathVariable Long userId) {
        service.enableUser(userId);
    }
}
