package com.example.nirogi.successstory.dto;

import com.example.nirogi.successstory.enums.StoryStatus;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class SuccessStoryResponseDTO {
    private Long id;
    private String beneficiaryName;
    private String fatherName;
    private Integer age;
    private String ageUnit;
    private String mobile;
    private String pppNo;
    private Long districtId;
    private String districtName;
    private String diagnosis;
    private String detectedAt;
    private String detectedBy;
    private String treatment;
    private Boolean consentGiven;
    private String beforeImageUrl;
    private String afterImageUrl;
    private StoryStatus status;
    private String rejectionReason;
    private Long submittedBy;
    private LocalDateTime submittedAt;
    private Long reviewedBy;
    private LocalDateTime reviewedAt;
    private LocalDateTime publishedAt;
    private Boolean resubmitted;
}
