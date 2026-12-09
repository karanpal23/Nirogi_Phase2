package com.example.nirogi.successstory.mapper;

import com.example.nirogi.successstory.dto.*;
import com.example.nirogi.successstory.entity.SuccessStory;
import com.example.nirogi.successstory.entity.SuccessStoryAuditLog;
import org.springframework.stereotype.Component;

@Component
public class SuccessStoryMapper {

    private static final String IMAGE_URL_PREFIX = "/api/v1/public/success-stories/images/";

    public SuccessStory toEntity(CreateSuccessStoryDTO dto) {
        return SuccessStory.builder()
                .beneficiaryName(dto.getBeneficiaryName())
                .fatherName(dto.getFatherName())
                .age(dto.getAge())
                .ageUnit(dto.getAgeUnit() != null ? dto.getAgeUnit() : "years")
                .mobile(dto.getMobile())
                .pppNo(dto.getPppNo())
                .districtId(dto.getDistrictId())
                .districtName(dto.getDistrictName())
                .diagnosis(dto.getDiagnosis())
                .detectedAt(dto.getDetectedAt())
                .detectedBy(dto.getDetectedBy())
                .treatment(dto.getTreatment())
                .consentGiven(dto.getConsentGiven())
                .build();
    }

    public PublicSuccessStoryDTO toPublicDTO(SuccessStory entity) {
        return PublicSuccessStoryDTO.builder()
                .id(entity.getId())
                .beneficiaryFirstName(extractFirstName(entity.getBeneficiaryName()))
                .age(entity.getAge())
                .ageUnit(entity.getAgeUnit())
                .districtName(entity.getDistrictName())
                .diagnosis(entity.getDiagnosis())
                .detectedAt(entity.getDetectedAt())
                .detectedBy(entity.getDetectedBy())
                .treatment(entity.getTreatment())
                .beforeImageUrl(toImageUrl(entity.getBeforeImagePath()))
                .afterImageUrl(toImageUrl(entity.getAfterImagePath()))
                .publishedAt(entity.getPublishedAt())
                .build();
    }

    public SuccessStoryResponseDTO toResponseDTO(SuccessStory entity) {
        return SuccessStoryResponseDTO.builder()
                .id(entity.getId())
                .beneficiaryName(entity.getBeneficiaryName())
                .fatherName(entity.getFatherName())
                .age(entity.getAge())
                .ageUnit(entity.getAgeUnit())
                .mobile(entity.getMobile())
                .pppNo(entity.getPppNo())
                .districtId(entity.getDistrictId())
                .districtName(entity.getDistrictName())
                .diagnosis(entity.getDiagnosis())
                .detectedAt(entity.getDetectedAt())
                .detectedBy(entity.getDetectedBy())
                .treatment(entity.getTreatment())
                .consentGiven(entity.getConsentGiven())
                .beforeImageUrl(toImageUrl(entity.getBeforeImagePath()))
                .afterImageUrl(toImageUrl(entity.getAfterImagePath()))
                .status(entity.getStatus())
                .rejectionReason(entity.getRejectionReason())
                .submittedBy(entity.getSubmittedBy())
                .submittedAt(entity.getSubmittedAt())
                .reviewedBy(entity.getReviewedBy())
                .reviewedAt(entity.getReviewedAt())
                .publishedAt(entity.getPublishedAt())
                .resubmitted(entity.getResubmitted())
                .build();
    }

    public SuccessStoryListItemDTO toListItemDTO(SuccessStory entity) {
        return SuccessStoryListItemDTO.builder()
                .id(entity.getId())
                .beneficiaryName(entity.getBeneficiaryName())
                .age(entity.getAge())
                .ageUnit(entity.getAgeUnit())
                .districtName(entity.getDistrictName())
                .diagnosis(entity.getDiagnosis())
                .status(entity.getStatus())
                .rejectionReason(entity.getRejectionReason())
                .afterImageUrl(toImageUrl(entity.getAfterImagePath()))
                .submittedAt(entity.getSubmittedAt())
                .publishedAt(entity.getPublishedAt())
                .resubmitted(entity.getResubmitted())
                .build();
    }

    public AuditLogEntryDTO toAuditLogDTO(SuccessStoryAuditLog log) {
        return AuditLogEntryDTO.builder()
                .id(log.getId())
                .action(log.getAction())
                .performedBy(log.getPerformedBy())
                .performedAt(log.getPerformedAt())
                .details(log.getDetails())
                .build();
    }

    private String extractFirstName(String fullName) {
        if (fullName == null || fullName.trim().isEmpty()) {
            return "";
        }
        return fullName.trim().split("\\s+")[0];
    }

    private String toImageUrl(String path) {
        if (path == null || path.isEmpty()) {
            return null;
        }
        String filename = path.contains("/") ? path.substring(path.lastIndexOf('/') + 1) : path;
        if (filename.contains("\\")) {
            filename = filename.substring(filename.lastIndexOf('\\') + 1);
        }
        return IMAGE_URL_PREFIX + filename;
    }
}
