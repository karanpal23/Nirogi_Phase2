package com.example.nirogi.successstory.repository;

import com.example.nirogi.successstory.entity.SuccessStory;
import com.example.nirogi.successstory.enums.StoryStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;

public interface SuccessStoryRepository extends JpaRepository<SuccessStory, Long> {

    Page<SuccessStory> findByStatus(StoryStatus status, Pageable pageable);

    Page<SuccessStory> findByStatusAndDistrictId(StoryStatus status, Long districtId, Pageable pageable);

    Page<SuccessStory> findBySubmittedBy(Long submittedBy, Pageable pageable);

    @Query("SELECT COUNT(s) FROM SuccessStory s WHERE s.submittedBy = :userId AND s.submittedAt >= :startOfDay AND s.submittedAt < :endOfDay")
    long countBySubmittedByAndDate(@Param("userId") Long userId, @Param("startOfDay") LocalDateTime startOfDay, @Param("endOfDay") LocalDateTime endOfDay);

    @Query("SELECT COUNT(s) FROM SuccessStory s WHERE s.status = :status")
    long countByStatus(@Param("status") StoryStatus status);
}
