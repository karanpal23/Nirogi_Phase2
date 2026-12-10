package com.example.nirogi.beneficiary.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.example.nirogi.beneficiary.entity.UploadBatch;

import java.util.Optional;

public interface UploadBatchRepository
extends JpaRepository<UploadBatch, Long> {

    /** Idempotency lookup: has this batch id already been uploaded? */
    Optional<UploadBatch> findFirstByBatchId(String batchId);
}