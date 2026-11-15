package com.example.nirogi.user.serviceImpl;


import com.example.nirogi.auth.util.SecurityUtil;
import com.example.nirogi.common.dto.PageResponseDTO;
import com.example.nirogi.common.exception.ResourceNotFoundException;
import com.example.nirogi.user.dto.CreateUserRequestDTO;
import com.example.nirogi.user.dto.UserResponseDTO;
import com.example.nirogi.user.entity.User;
import com.example.nirogi.user.entity.UserRoleHistory;
import com.example.nirogi.user.entity.UserStatusHistory;
import com.example.nirogi.user.repository.UserRepository;
import com.example.nirogi.user.repository.UserRoleHistoryRepository;
import com.example.nirogi.user.repository.UserStatusHistoryRepository;
import com.example.nirogi.user.service.UserService;
import com.example.nirogi.user.utils.PasswordGenerator;
import com.example.nirogi.user.utils.UsernameGenerator;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.persistence.criteria.Predicate;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class UserServiceImpl implements UserService {

    private final UserRepository repository;
    private final UsernameGenerator usernameGenerator;
    private final PasswordGenerator passwordGenerator;
    private final PasswordEncoder encoder;
    private final UserRoleHistoryRepository roleHistoryRepository;
    private final UserStatusHistoryRepository statusHistoryRepository;


    @Override
    public PageResponseDTO<UserResponseDTO> getUsers(String role, Boolean isActive, Long districtId, Pageable pageable) {
        // ADMIN is automatically scoped to their own district
        String currentRole = SecurityUtil.getCurrentUserRole();
        Long scopedDistrictId = districtId;
        if (!"SUPERADMIN".equals(currentRole)) {
            Long currentUserId = SecurityUtil.getCurrentUserId();
            User currentUser = repository.findById(currentUserId)
                    .orElseThrow(() -> new ResourceNotFoundException("User", currentUserId));
            scopedDistrictId = currentUser.getDistrictId();
        }

        final Long finalDistrictId = scopedDistrictId;

        Specification<User> spec = (root, query, cb) -> {
            Predicate predicates = cb.conjunction();
            if (role != null && !role.trim().isEmpty()) {
                predicates = cb.and(predicates, cb.equal(root.get("role"), role));
            }
            if (isActive != null) {
                predicates = cb.and(predicates, cb.equal(root.get("isActive"), isActive));
            }
            if (finalDistrictId != null) {
                predicates = cb.and(predicates, cb.equal(root.get("districtId"), finalDistrictId));
            }
            return predicates;
        };

        return PageResponseDTO.of(repository.findAll(spec, pageable).map(this::mapToDTO));
    }


    @Override
    @Transactional
    public UserResponseDTO createUser(CreateUserRequestDTO request, Long createdBy) {
        Long sequence = repository.countByRoleAndFirstName(request.getRole(), request.getFirstName()) + 1;
        String username = usernameGenerator.generate(request.getRole(), request.getFirstName(), sequence);

        while (repository.existsByUsername(username)) {
            sequence++;
            username = usernameGenerator.generate(request.getRole(), request.getFirstName(), sequence);
        }

        String password = encoder.encode(passwordGenerator.generateInitialPassword(username));

        User user = User.builder()
                .username(username)
                .passwordHash(password)
                .role(request.getRole())
                .firstName(request.getFirstName())
                .lastName(request.getLastName())
                .mobile(request.getMobile())
                .email(request.getEmail())
                .designationId(request.getDesignationId())
                .districtId(request.getDistrictId())
                .facilityId(request.getFacilityId())
                .facilityTypeId(request.getFacilityTypeId())
                .createdBy(createdBy)
                .createdAt(LocalDateTime.now())
                .isActive(true)
                .build();

        repository.save(user);

        roleHistoryRepository.save(UserRoleHistory.builder()
                .userId(user.getId())
                .oldRole(null)
                .newRole(user.getRole())
                .changedBy(createdBy)
                .changedAt(LocalDateTime.now())
                .build());

        statusHistoryRepository.save(UserStatusHistory.builder()
                .userId(user.getId())
                .oldActive(null)
                .newActive(Boolean.TRUE)
                .changedBy(createdBy)
                .reason("User created")
                .changedAt(LocalDateTime.now())
                .build());

        return mapToDTO(user);
    }


    @Override
    @Transactional
    public void disableUser(Long userId) {
        User user = repository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", userId));

        Boolean previousActive = user.getIsActive();
        user.setIsActive(false);
        repository.save(user);

        statusHistoryRepository.save(UserStatusHistory.builder()
                .userId(user.getId())
                .oldActive(previousActive)
                .newActive(Boolean.FALSE)
                .changedBy(SecurityUtil.getCurrentUserId())
                .reason("User disabled")
                .changedAt(LocalDateTime.now())
                .build());
    }


    @Override
    @Transactional
    public void enableUser(Long userId) {
        User user = repository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", userId));

        Boolean previousActive = user.getIsActive();
        user.setIsActive(true);
        repository.save(user);

        statusHistoryRepository.save(UserStatusHistory.builder()
                .userId(user.getId())
                .oldActive(previousActive)
                .newActive(Boolean.TRUE)
                .changedBy(SecurityUtil.getCurrentUserId())
                .reason("User re-enabled")
                .changedAt(LocalDateTime.now())
                .build());
    }


    private UserResponseDTO mapToDTO(User user) {
        return UserResponseDTO.builder()
                .id(user.getId())
                .username(user.getUsername())
                .role(user.getRole())
                .firstName(user.getFirstName())
                .lastName(user.getLastName())
                .mobile(user.getMobile())
                .email(user.getEmail())
                .designationId(user.getDesignationId())
                .districtId(user.getDistrictId())
                .facilityId(user.getFacilityId())
                .facilityTypeId(user.getFacilityTypeId())
                .isActive(user.getIsActive())
                .build();
    }
}
