package com.example.nirogi.user.dto;

import lombok.Data;

import javax.validation.constraints.Email;
import javax.validation.constraints.NotBlank;
import javax.validation.constraints.Pattern;

@Data
public class CreateUserRequestDTO {

    @NotBlank(message = "role is required")
    private String role;

    @NotBlank(message = "firstName is required")
    private String firstName;

    private String lastName;

    @NotBlank(message = "mobile is required")
    @Pattern(regexp = "^[0-9]{10}$", message = "mobile must be a 10-digit number")
    private String mobile;

    @Email(message = "email must be a valid address")
    private String email;

    private Long designationId;

    private Long districtId;

    private Long facilityId;

    private Long facilityTypeId;
}
