package com.example.nirogi.successstory.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class AuditLogEntryDTO {
    private Long id;
    private String action;
    private Long performedBy;
    private LocalDateTime performedAt;
    private String details;
}
