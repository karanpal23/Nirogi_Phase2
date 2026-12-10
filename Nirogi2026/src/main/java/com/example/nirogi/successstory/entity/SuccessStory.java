package com.example.nirogi.successstory.entity;

import com.example.nirogi.successstory.enums.StoryStatus;
import lombok.*;

import javax.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "success_stories",
        indexes = {
                @Index(name = "idx_ss_status", columnList = "status"),
                @Index(name = "idx_ss_district", columnList = "districtId"),
                @Index(name = "idx_ss_submitted_by", columnList = "submittedBy"),
                @Index(name = "idx_ss_published_at", columnList = "publishedAt")
        }
)
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SuccessStory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String beneficiaryName;

    @Column(nullable = false, length = 200)
    private String fatherName;

    @Column(nullable = false)
    private Integer age;

    @Column(length = 10)
    @Builder.Default
    private String ageUnit = "years";

    @Column(nullable = false, length = 15)
    private String mobile;

    @Column(nullable = false, length = 50)
    private String pppNo;

    @Column(nullable = false)
    private Long districtId;

    @Column(nullable = false, length = 100)
    private String districtName;

    @Column(nullable = false, length = 500)
    private String diagnosis;

    @Column(nullable = false, length = 200)
    private String detectedAt;

    @Column(nullable = false, length = 200)
    private String detectedBy;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String treatment;

    @Column(nullable = false)
    @Builder.Default
    private Boolean consentGiven = false;

    @Column(length = 500)
    private String beforeImagePath;

    @Column(nullable = false, length = 500)
    private String afterImagePath;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private StoryStatus status = StoryStatus.PENDING;

    @Column(columnDefinition = "TEXT")
    private String rejectionReason;

    @Column(nullable = false)
    private Long submittedBy;

    @Column(nullable = false)
    private LocalDateTime submittedAt;

    private Long reviewedBy;

    private LocalDateTime reviewedAt;

    private LocalDateTime publishedAt;

    private LocalDateTime updatedAt;

    @Builder.Default
    private Boolean resubmitted = false;
}
