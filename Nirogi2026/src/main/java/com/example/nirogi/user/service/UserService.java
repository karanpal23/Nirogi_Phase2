package com.example.nirogi.user.service;

import com.example.nirogi.common.dto.PageResponseDTO;
import com.example.nirogi.user.dto.CreateUserRequestDTO;
import com.example.nirogi.user.dto.UserResponseDTO;
import org.springframework.data.domain.Pageable;

public interface UserService {

    UserResponseDTO createUser(CreateUserRequestDTO request, Long createdBy);

    void disableUser(Long userId);

    void enableUser(Long userId);

    PageResponseDTO<UserResponseDTO> getUsers(String role, Boolean isActive, Long districtId, Pageable pageable);
}
