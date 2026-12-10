package com.example.nirogi.successstory.dto;

import lombok.Getter;
import lombok.Setter;

import javax.validation.constraints.NotBlank;
import javax.validation.constraints.NotNull;

@Getter
@Setter
public class ReviewActionDTO {

    @NotNull
    private Long storyId;

    @NotBlank
    private String action;

    private String rejectionReason;
}
