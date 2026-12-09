package com.example.nirogi.successstory.dto;

import com.example.nirogi.successstory.enums.StoryStatus;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class SuccessStoryListItemDTO {
    private Long id;
    private String beneficiaryName;
    private Integer age;
    private String ageUnit;
    private String districtName;
    private String diagnosis;
    private StoryStatus status;
    private String rejectionReason;
    private String afterImageUrl;
    private LocalDateTime submittedAt;
    private LocalDateTime publishedAt;
    private Boolean resubmitted;
}
