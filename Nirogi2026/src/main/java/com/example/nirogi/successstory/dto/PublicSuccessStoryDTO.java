package com.example.nirogi.successstory.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class PublicSuccessStoryDTO {
    private Long id;
    private String beneficiaryFirstName;
    private Integer age;
    private String ageUnit;
    private String districtName;
    private String diagnosis;
    private String detectedAt;
    private String detectedBy;
    private String treatment;
    private String beforeImageUrl;
    private String afterImageUrl;
    private LocalDateTime publishedAt;
}
