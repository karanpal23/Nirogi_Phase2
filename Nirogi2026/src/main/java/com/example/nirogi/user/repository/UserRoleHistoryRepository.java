package com.example.nirogi.user.repository;

import com.example.nirogi.user.entity.UserRoleHistory;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface UserRoleHistoryRepository
        extends JpaRepository<UserRoleHistory, Long> {

    List<UserRoleHistory> findByUserIdOrderByChangedAtDesc(Long userId);
}
