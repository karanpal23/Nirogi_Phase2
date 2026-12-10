package com.example.nirogi.successstory.dto;

import lombok.Getter;
import lombok.Setter;

import javax.validation.constraints.NotBlank;
import javax.validation.constraints.NotNull;
import javax.validation.constraints.Size;

@Getter
@Setter
public class CreateSuccessStoryDTO {

    @NotBlank
    @Size(max = 200)
    private String beneficiaryName;

    @NotBlank
    @Size(max = 200)
    private String fatherName;

    @NotNull
    private Integer age;

    private String ageUnit = "years";

    @NotBlank
    @Size(max = 15)
    private String mobile;

    @NotBlank
    @Size(max = 50)
    private String pppNo;

    @NotNull
    private Long districtId;

    @NotBlank
    @Size(max = 100)
    private String districtName;

    @NotBlank
    @Size(max = 500)
    private String diagnosis;

    @NotBlank
    @Size(max = 200)
    private String detectedAt;

    @NotBlank
    @Size(max = 200)
    private String detectedBy;

    @NotBlank
    private String treatment;

    @NotNull
    private Boolean consentGiven;
}
