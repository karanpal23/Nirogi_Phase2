package com.example.nirogi.successstory.service;

import com.example.nirogi.common.dto.PageResponseDTO;
import com.example.nirogi.successstory.dto.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface SuccessStoryService {

    SuccessStoryResponseDTO submitStory(CreateSuccessStoryDTO dto, MultipartFile afterImage, MultipartFile beforeImage, Long userId);

    SuccessStoryResponseDTO updateStory(Long storyId, CreateSuccessStoryDTO dto, MultipartFile afterImage, MultipartFile beforeImage, Long userId);

    SuccessStoryResponseDTO reviewStory(ReviewActionDTO dto, Long reviewerId);

    PageResponseDTO<PublicSuccessStoryDTO> getPublishedStories(int page, int size, Long districtId);

    PageResponseDTO<SuccessStoryListItemDTO> getStoriesByStatus(String status, int page, int size);

    PageResponseDTO<SuccessStoryListItemDTO> getMyStories(Long userId, int page, int size);

    SuccessStoryResponseDTO getStoryById(Long storyId, Long userId, String role);

    List<AuditLogEntryDTO> getAuditLog(Long storyId);

    long getCountByStatus(String status);
}
