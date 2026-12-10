package com.example.nirogi.beneficiary.serviceImpl;


import com.example.nirogi.beneficiary.dto.*;
import com.example.nirogi.beneficiary.entity.UploadBatch;
import com.example.nirogi.beneficiary.enums.BatchStatus;
import com.example.nirogi.beneficiary.enums.OperationType;
import com.example.nirogi.beneficiary.enums.SyncStatus;
import com.example.nirogi.beneficiary.importer.BeneficiarySyncProcessor;
import com.example.nirogi.beneficiary.importer.BeneficiarySyncProcessor.ChunkResult;
import com.example.nirogi.beneficiary.repository.UploadBatchRepository;
import com.example.nirogi.beneficiary.service.BeneficiaryService;
import com.example.nirogi.common.exception.BusinessException;

import lombok.RequiredArgsConstructor;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class BeneficiaryServiceImpl
        implements BeneficiaryService {

    private static final Logger log = LoggerFactory.getLogger(BeneficiaryServiceImpl.class);

    private final BeneficiarySyncProcessor processor;
    private final UploadBatchRepository batchRepo;

    @Value("${beneficiary.sync.max-batch-size:5000}")
    private int maxBatchSize;

    @Value("${beneficiary.sync.chunk-size:500}")
    private int chunkSize;

    @Override
    public BeneficiarySyncResponseDTO syncBeneficiaries(
            BeneficiarySyncRequestDTO request,
            Long adminId
    ) {

        validate(request);

        OperationType operationType = parseOperation(request.getBatchId());

        // Idempotency: never reprocess a batch that already completed.
        batchRepo.findFirstByBatchId(request.getBatchId()).ifPresent(existing -> {
            if (existing.getStatus() == BatchStatus.COMPLETED) {
                throw new BusinessException(
                        "Batch '" + request.getBatchId() + "' has already been processed.");
            }
        });

        List<BeneficiaryPayloadDTO> records = request.getBeneficiaries();

        UploadBatch batch = UploadBatch.builder()
                .batchId(request.getBatchId())
                .operationType(operationType)
                .uploadedBy(adminId)
                .uploadedAt(LocalDateTime.now())
                .totalRecords(records.size())
                .status(BatchStatus.PROCESSING)
                .build();
        batchRepo.save(batch);

        int success = 0;
        int failed = 0;
        long skipped = 0;

        int effectiveChunk = chunkSize <= 0 ? 1 : chunkSize;

        for (int start = 0; start < records.size(); start += effectiveChunk) {

            int end = Math.min(start + effectiveChunk, records.size());
            List<BeneficiaryPayloadDTO> chunk = records.subList(start, end);

            try {
                // Fast path: whole chunk in one transaction so JDBC batching engages.
                ChunkResult r = processor.processChunk(chunk, request.getBatchId());
                success += r.success;
                skipped += r.skipped;

            } catch (Exception chunkEx) {
                // Chunk rolled back as a unit. Reprocess each record in isolation
                // (REQUIRES_NEW) so one bad record no longer fails its neighbours.
                log.warn("Chunk [{}-{}) of batch {} failed ({}); falling back to per-record.",
                        start, end, request.getBatchId(), chunkEx.getMessage());

                for (BeneficiaryPayloadDTO dto : chunk) {
                    try {
                        SyncStatus outcome = processor.process(dto, request.getBatchId());
                        if (outcome == SyncStatus.SKIPPED) {
                            skipped++;
                        } else {
                            success++;
                        }
                    } catch (Exception ex) {
                        failed++;
                        safeRecordFailure(dto, request.getBatchId(), operationType, ex);
                    }
                }
            }
        }

        batch.setStatus(failed > 0 ? BatchStatus.FAILED : BatchStatus.COMPLETED);
        batchRepo.save(batch);

        return BeneficiarySyncResponseDTO.builder()
                .success(success)
                .failed(failed)
                .skipped(skipped)
                .build();
    }


    /* ---------------- helpers ---------------- */

    private void validate(BeneficiarySyncRequestDTO request) {
        if (request.getBatchId() == null || request.getBatchId().trim().isEmpty()) {
            throw new IllegalArgumentException("batchId is required");
        }
        List<BeneficiaryPayloadDTO> records = request.getBeneficiaries();
        if (records == null || records.isEmpty()) {
            throw new IllegalArgumentException("beneficiaries must not be empty");
        }
        if (maxBatchSize > 0 && records.size() > maxBatchSize) {
            throw new BusinessException(
                    "Batch of " + records.size() + " exceeds the limit of " + maxBatchSize
                            + ". Split it into smaller chunks.");
        }
    }

    private OperationType parseOperation(String batchId) {
        try {
            return OperationType.valueOf(batchId.split("_")[0]);
        } catch (Exception ex) {
            throw new IllegalArgumentException(
                    "batchId must start with a valid operation (NEW_/MOD_/DEL_): " + batchId);
        }
    }

    private void safeRecordFailure(BeneficiaryPayloadDTO dto, String batchId,
                                   OperationType operationType, Exception cause) {
        try {
            processor.recordFailure(dto, batchId, operationType,
                    cause.getMessage() == null ? cause.toString() : cause.getMessage());
        } catch (Exception logEx) {
            // Never let logging failure mask the original outcome.
            log.warn("Could not persist failure log for member {} in batch {}: {}",
                    dto.getMemberId(), batchId, logEx.getMessage());
        }
    }
}
