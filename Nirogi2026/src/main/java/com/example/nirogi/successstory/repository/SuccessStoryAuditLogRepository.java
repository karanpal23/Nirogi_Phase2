package com.example.nirogi.successstory.repository;

import com.example.nirogi.successstory.entity.SuccessStoryAuditLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SuccessStoryAuditLogRepository extends JpaRepository<SuccessStoryAuditLog, Long> {

    List<SuccessStoryAuditLog> findByStoryIdOrderByPerformedAtDesc(Long storyId);
}
