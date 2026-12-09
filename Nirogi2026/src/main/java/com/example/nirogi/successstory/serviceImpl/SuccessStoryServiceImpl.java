package com.example.nirogi.successstory.serviceImpl;

import com.example.nirogi.common.dto.PageResponseDTO;
import com.example.nirogi.common.exception.BusinessException;
import com.example.nirogi.common.exception.ResourceNotFoundException;
import com.example.nirogi.successstory.dto.*;
import com.example.nirogi.successstory.entity.SuccessStory;
import com.example.nirogi.successstory.entity.SuccessStoryAuditLog;
import com.example.nirogi.successstory.enums.StoryStatus;
import com.example.nirogi.successstory.mapper.SuccessStoryMapper;
import com.example.nirogi.successstory.repository.SuccessStoryAuditLogRepository;
import com.example.nirogi.successstory.repository.SuccessStoryRepository;
import com.example.nirogi.successstory.service.SuccessStoryService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional
public class SuccessStoryServiceImpl implements SuccessStoryService {

    private final SuccessStoryRepository storyRepository;
    private final SuccessStoryAuditLogRepository auditLogRepository;
    private final SuccessStoryMapper mapper;

    @Value("${app.upload.dir:uploads/success-stories}")
    private String uploadDir;

    @Override
    public SuccessStoryResponseDTO submitStory(CreateSuccessStoryDTO dto, MultipartFile afterImage, MultipartFile beforeImage, Long userId) {
        LocalDateTime startOfDay = LocalDate.now().atStartOfDay();
        LocalDateTime endOfDay = LocalDate.now().atTime(LocalTime.MAX);
        long todayCount = storyRepository.countBySubmittedByAndDate(userId, startOfDay, endOfDay);
        if (todayCount >= 1) {
            throw new BusinessException("You can only submit one success story per day");
        }

        if (!dto.getConsentGiven()) {
            throw new BusinessException("Patient consent is required to submit a success story");
        }

        SuccessStory story = mapper.toEntity(dto);
        story.setSubmittedBy(userId);
        story.setSubmittedAt(LocalDateTime.now());
        story.setStatus(StoryStatus.PENDING);

        String afterPath = saveImage(afterImage, "after");
        story.setAfterImagePath(afterPath);

        if (beforeImage != null && !beforeImage.isEmpty()) {
            String beforePath = saveImage(beforeImage, "before");
            story.setBeforeImagePath(beforePath);
        }

        story = storyRepository.save(story);

        logAudit(story.getId(), "SUBMITTED", userId, "Story submitted for review");

        return mapper.toResponseDTO(story);
    }

    @Override
    public SuccessStoryResponseDTO updateStory(Long storyId, CreateSuccessStoryDTO dto, MultipartFile afterImage, MultipartFile beforeImage, Long userId) {
        SuccessStory story = storyRepository.findById(storyId)
                .orElseThrow(() -> new ResourceNotFoundException("Success story not found"));

        if (!story.getSubmittedBy().equals(userId)) {
            throw new BusinessException("You can only edit your own stories");
        }

        if (story.getStatus() != StoryStatus.REJECTED) {
            throw new BusinessException("Only rejected stories can be edited");
        }

        story.setBeneficiaryName(dto.getBeneficiaryName());
        story.setFatherName(dto.getFatherName());
        story.setAge(dto.getAge());
        story.setAgeUnit(dto.getAgeUnit() != null ? dto.getAgeUnit() : "years");
        story.setMobile(dto.getMobile());
        story.setPppNo(dto.getPppNo());
        story.setDistrictId(dto.getDistrictId());
        story.setDistrictName(dto.getDistrictName());
        story.setDiagnosis(dto.getDiagnosis());
        story.setDetectedAt(dto.getDetectedAt());
        story.setDetectedBy(dto.getDetectedBy());
        story.setTreatment(dto.getTreatment());
        story.setConsentGiven(dto.getConsentGiven());

        if (afterImage != null && !afterImage.isEmpty()) {
            String afterPath = saveImage(afterImage, "after");
            story.setAfterImagePath(afterPath);
        }

        if (beforeImage != null && !beforeImage.isEmpty()) {
            String beforePath = saveImage(beforeImage, "before");
            story.setBeforeImagePath(beforePath);
        }

        story.setStatus(StoryStatus.PENDING);
        story.setRejectionReason(null);
        story.setResubmitted(true);
        story.setUpdatedAt(LocalDateTime.now());
        story.setReviewedBy(null);
        story.setReviewedAt(null);

        story = storyRepository.save(story);

        logAudit(story.getId(), "RESUBMITTED", userId, "Story edited and resubmitted for review");

        return mapper.toResponseDTO(story);
    }

    @Override
    public SuccessStoryResponseDTO reviewStory(ReviewActionDTO dto, Long reviewerId) {
        SuccessStory story = storyRepository.findById(dto.getStoryId())
                .orElseThrow(() -> new ResourceNotFoundException("Success story not found"));

        if (story.getStatus() != StoryStatus.PENDING) {
            throw new BusinessException("Only pending stories can be reviewed");
        }

        String action = dto.getAction().toUpperCase();
        if ("APPROVE".equals(action)) {
            story.setStatus(StoryStatus.PUBLISHED);
            story.setPublishedAt(LocalDateTime.now());
            story.setReviewedBy(reviewerId);
            story.setReviewedAt(LocalDateTime.now());

            logAudit(story.getId(), "APPROVED", reviewerId, "Story approved and published");

        } else if ("REJECT".equals(action)) {
            if (dto.getRejectionReason() == null || dto.getRejectionReason().trim().isEmpty()) {
                throw new BusinessException("Rejection reason is required");
            }
            story.setStatus(StoryStatus.REJECTED);
            story.setRejectionReason(dto.getRejectionReason().trim());
            story.setReviewedBy(reviewerId);
            story.setReviewedAt(LocalDateTime.now());

            logAudit(story.getId(), "REJECTED", reviewerId, "Rejected: " + dto.getRejectionReason().trim());

        } else {
            throw new BusinessException("Invalid review action. Use APPROVE or REJECT");
        }

        story = storyRepository.save(story);
        return mapper.toResponseDTO(story);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponseDTO<PublicSuccessStoryDTO> getPublishedStories(int page, int size, Long districtId) {
        PageRequest pageRequest = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "publishedAt"));
        Page<SuccessStory> stories;

        if (districtId != null) {
            stories = storyRepository.findByStatusAndDistrictId(StoryStatus.PUBLISHED, districtId, pageRequest);
        } else {
            stories = storyRepository.findByStatus(StoryStatus.PUBLISHED, pageRequest);
        }

        return PageResponseDTO.of(stories.map(mapper::toPublicDTO));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponseDTO<SuccessStoryListItemDTO> getStoriesByStatus(String status, int page, int size) {
        StoryStatus storyStatus = StoryStatus.valueOf(status.toUpperCase());
        PageRequest pageRequest = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "submittedAt"));
        Page<SuccessStory> stories = storyRepository.findByStatus(storyStatus, pageRequest);
        return PageResponseDTO.of(stories.map(mapper::toListItemDTO));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponseDTO<SuccessStoryListItemDTO> getMyStories(Long userId, int page, int size) {
        PageRequest pageRequest = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "submittedAt"));
        Page<SuccessStory> stories = storyRepository.findBySubmittedBy(userId, pageRequest);
        return PageResponseDTO.of(stories.map(mapper::toListItemDTO));
    }

    @Override
    @Transactional(readOnly = true)
    public SuccessStoryResponseDTO getStoryById(Long storyId, Long userId, String role) {
        SuccessStory story = storyRepository.findById(storyId)
                .orElseThrow(() -> new ResourceNotFoundException("Success story not found"));
        if ("NODAL_OFFICER".equals(role) && !story.getSubmittedBy().equals(userId)) {
            throw new BusinessException("You can only view your own stories");
        }
        return mapper.toResponseDTO(story);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AuditLogEntryDTO> getAuditLog(Long storyId) {
        List<SuccessStoryAuditLog> logs = auditLogRepository.findByStoryIdOrderByPerformedAtDesc(storyId);
        return logs.stream().map(mapper::toAuditLogDTO).collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public long getCountByStatus(String status) {
        StoryStatus storyStatus = StoryStatus.valueOf(status.toUpperCase());
        return storyRepository.countByStatus(storyStatus);
    }

    private void logAudit(Long storyId, String action, Long performedBy, String details) {
        SuccessStoryAuditLog auditLog = SuccessStoryAuditLog.builder()
                .storyId(storyId)
                .action(action)
                .performedBy(performedBy)
                .performedAt(LocalDateTime.now())
                .details(details)
                .build();
        auditLogRepository.save(auditLog);
    }

    private static final Set<String> ALLOWED_CONTENT_TYPES = new HashSet<>(
            Arrays.asList("image/jpeg", "image/png", "image/webp"));
    private static final Set<String> ALLOWED_EXTENSIONS = new HashSet<>(
            Arrays.asList(".jpg", ".jpeg", ".png", ".webp"));

    private String saveImage(MultipartFile file, String prefix) {
        try {
            String contentType = file.getContentType();
            if (contentType == null || !ALLOWED_CONTENT_TYPES.contains(contentType.toLowerCase())) {
                throw new BusinessException("Only JPEG, PNG, and WebP images are allowed");
            }

            Path uploadPath = Paths.get(uploadDir);
            if (!Files.exists(uploadPath)) {
                Files.createDirectories(uploadPath);
            }

            String originalFilename = file.getOriginalFilename();
            String extension = "";
            if (originalFilename != null && originalFilename.contains(".")) {
                extension = originalFilename.substring(originalFilename.lastIndexOf('.')).toLowerCase();
            }
            if (!ALLOWED_EXTENSIONS.contains(extension)) {
                throw new BusinessException("Only .jpg, .jpeg, .png, and .webp file extensions are allowed");
            }
            String filename = prefix + "_" + UUID.randomUUID().toString() + extension;
            Path filePath = uploadPath.resolve(filename);
            Files.copy(file.getInputStream(), filePath, StandardCopyOption.REPLACE_EXISTING);

            return filePath.toString();
        } catch (IOException e) {
            log.error("Failed to save image", e);
            throw new BusinessException("Failed to upload image: " + e.getMessage());
        }
    }
}
