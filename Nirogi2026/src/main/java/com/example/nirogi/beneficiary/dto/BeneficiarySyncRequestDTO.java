package com.example.nirogi.beneficiary.dto;

import java.util.List;

import javax.validation.constraints.NotBlank;
import javax.validation.constraints.NotEmpty;

import lombok.Data;

@Data
public class BeneficiarySyncRequestDTO {

    @NotBlank(message = "batchId is required")
    private String batchId;

    @NotEmpty(message = "beneficiaries must not be empty")
    private List<BeneficiaryPayloadDTO> beneficiaries;
}
