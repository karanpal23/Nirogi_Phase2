package com.example.nirogi.user.repository;

import com.example.nirogi.user.entity.UserStatusHistory;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface UserStatusHistoryRepository
        extends JpaRepository<UserStatusHistory, Long> {

    List<UserStatusHistory> findByUserIdOrderByChangedAtDesc(Long userId);
}
