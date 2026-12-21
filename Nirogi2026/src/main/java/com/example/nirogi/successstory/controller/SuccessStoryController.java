package com.example.nirogi.successstory.controller;

import com.example.nirogi.auth.util.SecurityUtil;
import com.example.nirogi.common.dto.PageResponseDTO;
import com.example.nirogi.successstory.dto.*;
import com.example.nirogi.successstory.service.SuccessStoryService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import javax.validation.Valid;

import java.util.List;

@RestController
@RequestMapping("/success-stories")
@RequiredArgsConstructor
public class SuccessStoryController {

    private final SuccessStoryService successStoryService;

    @PostMapping
    @PreAuthorize("hasRole('NODAL_OFFICER')")
    public ResponseEntity<SuccessStoryResponseDTO> submitStory(
            @Valid @RequestPart("story") CreateSuccessStoryDTO dto,
            @RequestPart("afterImage") MultipartFile afterImage,
            @RequestPart(value = "beforeImage", required = false) MultipartFile beforeImage
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(successStoryService.submitStory(dto, afterImage, beforeImage, userId));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('NODAL_OFFICER')")
    public ResponseEntity<SuccessStoryResponseDTO> updateStory(
            @PathVariable Long id,
            @Valid @RequestPart("story") CreateSuccessStoryDTO dto,
            @RequestPart(value = "afterImage", required = false) MultipartFile afterImage,
            @RequestPart(value = "beforeImage", required = false) MultipartFile beforeImage
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(successStoryService.updateStory(id, dto, afterImage, beforeImage, userId));
    }

    @PostMapping("/review")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPERADMIN')")
    public ResponseEntity<SuccessStoryResponseDTO> reviewStory(@Valid @RequestBody ReviewActionDTO dto) {
        Long reviewerId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(successStoryService.reviewStory(dto, reviewerId));
    }

    @GetMapping("/by-status")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPERADMIN')")
    public ResponseEntity<PageResponseDTO<SuccessStoryListItemDTO>> getStoriesByStatus(
            @RequestParam String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        return ResponseEntity.ok(successStoryService.getStoriesByStatus(status, page, size));
    }

    @GetMapping("/my-stories")
    @PreAuthorize("hasRole('NODAL_OFFICER')")
    public ResponseEntity<PageResponseDTO<SuccessStoryListItemDTO>> getMyStories(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(successStoryService.getMyStories(userId, page, size));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPERADMIN', 'NODAL_OFFICER')")
    public ResponseEntity<SuccessStoryResponseDTO> getStoryById(@PathVariable Long id) {
        Long userId = SecurityUtil.getCurrentUserId();
        String role = SecurityUtil.getCurrentUserRole();
        return ResponseEntity.ok(successStoryService.getStoryById(id, userId, role));
    }

    @GetMapping("/{id}/audit-log")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPERADMIN')")
    public ResponseEntity<List<AuditLogEntryDTO>> getAuditLog(@PathVariable Long id) {
        return ResponseEntity.ok(successStoryService.getAuditLog(id));
    }

    @GetMapping("/count")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPERADMIN')")
    public ResponseEntity<Long> getCountByStatus(@RequestParam String status) {
        return ResponseEntity.ok(successStoryService.getCountByStatus(status));
    }
}
