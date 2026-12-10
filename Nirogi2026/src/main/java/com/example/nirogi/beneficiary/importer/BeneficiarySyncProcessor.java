package com.example.nirogi.beneficiary.importer;

import com.example.nirogi.beneficiary.dto.BeneficiaryPayloadDTO;
import com.example.nirogi.beneficiary.entity.*;
import com.example.nirogi.beneficiary.enums.*;
import com.example.nirogi.beneficiary.mapper.BeneficiaryMapper;
import com.example.nirogi.beneficiary.repository.*;
import com.example.nirogi.beneficiary.rules.BeneficiaryComparisonRule;
import com.example.nirogi.beneficiary.util.BeneficiaryHashUtil;
import com.example.nirogi.common.exception.BusinessException;
import com.example.nirogi.common.exception.ResourceNotFoundException;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class BeneficiarySyncProcessor {

    private final BeneficiaryRepository beneficiaryRepo;

    private final BeneficiarySnapshotRepository snapshotRepo;

    private final BeneficiarySyncLogRepository logRepo;

    private final BeneficiaryMapper beneficiaryMapper;

    private final BeneficiaryComparisonRule comparisonRule;

    private final BeneficiaryHashUtil hashUtil;


    /**
     * Process ONE record in its OWN transaction ({@code REQUIRES_NEW}) - the
     * isolation path. A failure rolls back only this record's partial writes and
     * never poisons the rest of the batch. Used as the fallback when a fast chunk
     * fails, and on its own when chunking is disabled.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public SyncStatus process(
            BeneficiaryPayloadDTO dto,
            String batchId
    ) {
        return processInternal(dto, batchId);
    }

    /**
     * Process a whole CHUNK in a single transaction - the fast path. All inserts
     * share one transaction so Hibernate JDBC batching engages (far fewer round
     * trips than one transaction per record). If ANY record throws, the entire
     * chunk rolls back and the caller falls back to per-record {@link #process}.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public ChunkResult processChunk(
            java.util.List<BeneficiaryPayloadDTO> chunk,
            String batchId
    ) {
        ChunkResult result = new ChunkResult();
        for (BeneficiaryPayloadDTO dto : chunk) {
            // Self-invocation is intentional: processInternal shares THIS chunk's
            // transaction (no REQUIRES_NEW), which is what enables batching.
            SyncStatus outcome = processInternal(dto, batchId);
            if (outcome == SyncStatus.SKIPPED) {
                result.skipped++;
            } else {
                result.success++;
            }
        }
        return result;
    }

    private SyncStatus processInternal(
            BeneficiaryPayloadDTO dto,
            String batchId
    ) {

        OperationType operationType =
                OperationType.valueOf(
                        batchId.split("_")[0]
                );

        switch (operationType) {

            case NEW:
                return processNew(dto, batchId);

            case MOD:
                return processMod(dto, batchId);

            case DEL:
                return processDelete(dto, batchId);

            default:
                throw new IllegalArgumentException(
                        "Unsupported operation type: " + operationType);
        }
    }

    /** Tally returned by {@link #processChunk} on the happy (committed) path. */
    public static class ChunkResult {
        public int success;
        public long skipped;
    }


    /**
     * Persist a FAILED sync log in its OWN transaction. Called by the orchestrator
     * after {@link #process} threw and its transaction rolled back - so this log
     * survives even though the record's writes did not.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordFailure(
            BeneficiaryPayloadDTO dto,
            String batchId,
            OperationType operationType,
            String message
    ) {
        createLog(dto, batchId, operationType, SyncStatus.FAILED, message);
    }


    private SyncStatus processNew(
            BeneficiaryPayloadDTO dto,
            String batchId
    ) {

        Optional<Beneficiary> existing =
                beneficiaryRepo.findByMemberId(
                        dto.getMemberId()
                );

        if (existing.isPresent()) {

            createLog(
                    dto,
                    batchId,
                    OperationType.NEW,
                    SyncStatus.SKIPPED,
                    "Beneficiary already exists. Use MOD batch."
            );

            return SyncStatus.SKIPPED;
        }

        Beneficiary beneficiary =
                beneficiaryMapper.mapToEntity(dto);

        beneficiaryRepo.save(beneficiary);

        String hash =
                hashUtil.generateHash(dto);

        createSnapshot(
                beneficiary,
                batchId,
                hash,
                1,
                true,
                BeneficiaryStatus.ACTIVE
        );

        createLog(
                dto,
                batchId,
                OperationType.NEW,
                SyncStatus.SUCCESS,
                "Beneficiary created"
        );

        return SyncStatus.SUCCESS;
    }


    private SyncStatus processMod(
            BeneficiaryPayloadDTO dto,
            String batchId
    ) {

        Beneficiary beneficiary =
                beneficiaryRepo.findByMemberId(
                        dto.getMemberId()
                ).orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Beneficiary", dto.getMemberId()
                        )
                );

        beneficiary.setPppId(
                dto.getPppId()
        );

        beneficiary.setFirstName(
                dto.getFirstName()
        );

        beneficiary.setLastName(
                dto.getLastName()
        );

        beneficiary.setFatherHusbandFirstname(
                dto.getFatherHusbandFirstname()
        );

        beneficiary.setFatherHusbandLastname(
                dto.getFatherHusbandLastname()
        );

        beneficiary.setBlockTownCity(
                dto.getBlockTownCity()
        );

        beneficiary.setWardVillage(
                dto.getWardVillage()
        );

        beneficiary.setDistrict(
                dto.getDistrict()
        );

        beneficiary.setDistrictLgd(
                dto.getDistrictLgd()
        );

        beneficiary.setBlockLgd(
                dto.getBlockLgd()
        );

        beneficiary.setWardLgd(
                dto.getWardLgd()
        );

        beneficiary.setIncome(
                dto.getIncome()
        );

        beneficiary.setAge(
                dto.getAge()
        );

        if (dto.getDateOfBirth() != null
                && !dto.getDateOfBirth().trim().isEmpty()) {

            beneficiary.setDateOfBirth(
                    LocalDate.parse(
                            dto.getDateOfBirth()
                    )
            );
        }

        beneficiary.setGender(
                dto.getGender()
        );

        beneficiary.setMobileNo(
                dto.getMobileNo()
        );

        beneficiary.setAddress(
                dto.getAddress()
        );

        beneficiary.setUpdatedAt(
                LocalDateTime.now()
        );

        beneficiaryRepo.save(beneficiary);

        BeneficiarySnapshot latestSnapshot =
                snapshotRepo
                .findByBeneficiaryIdAndIsLatestTrue(
                        beneficiary.getId()
                ).orElseThrow(() ->
                        new BusinessException(
                                "Latest snapshot missing for member " + dto.getMemberId()
                        )
                );

        String newHash =
                hashUtil.generateHash(dto);

        boolean requiresVersion =
                comparisonRule.requiresNewVersion(
                        latestSnapshot,
                        newHash
                );

        if (!requiresVersion) {

            createLog(
                    dto,
                    batchId,
                    OperationType.MOD,
                    SyncStatus.SKIPPED,
                    "No changes detected"
            );

            return SyncStatus.SKIPPED;
        }

        latestSnapshot.setIsLatest(false);

        snapshotRepo.save(latestSnapshot);

        createSnapshot(
                beneficiary,
                batchId,
                newHash,
                latestSnapshot.getVersionNo() + 1,
                true,
                BeneficiaryStatus.ACTIVE
        );

        createLog(
                dto,
                batchId,
                OperationType.MOD,
                SyncStatus.SUCCESS,
                "Beneficiary modified"
        );

        return SyncStatus.SUCCESS;
    }


    private SyncStatus processDelete(
            BeneficiaryPayloadDTO dto,
            String batchId
    ) {

        Beneficiary beneficiary =
                beneficiaryRepo.findByMemberId(
                        dto.getMemberId()
                ).orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Beneficiary", dto.getMemberId()
                        )
                );

        BeneficiarySnapshot latestSnapshot =
                snapshotRepo
                .findByBeneficiaryIdAndIsLatestTrue(
                        beneficiary.getId()
                ).orElseThrow(() ->
                        new BusinessException(
                                "Latest snapshot missing for member " + dto.getMemberId()
                        )
                );

        latestSnapshot.setIsLatest(false);

        snapshotRepo.save(latestSnapshot);

        createSnapshot(
                beneficiary,
                batchId,
                latestSnapshot.getRecordHash(),
                latestSnapshot.getVersionNo() + 1,
                true,
                BeneficiaryStatus.REMOVED
        );

        createLog(
                dto,
                batchId,
                OperationType.DEL,
                SyncStatus.SUCCESS,
                "Beneficiary removed"
        );

        return SyncStatus.SUCCESS;
    }


    private void createSnapshot(
            Beneficiary beneficiary,
            String batchId,
            String hash,
            Integer version,
            Boolean latest,
            BeneficiaryStatus status
    ) {

        BeneficiarySnapshot snapshot =
                BeneficiarySnapshot.builder()

                        .beneficiaryId(
                                beneficiary.getId()
                        )

                        .pppId(
                                beneficiary.getPppId()
                        )

                        .income(
                                beneficiary.getIncome()
                        )

                        .recordHash(
                                hash
                        )

                        .versionNo(
                                version
                        )

                        .isLatest(
                                latest
                        )

                        .beneficiaryStatus(
                                status
                        )

                        .batchId(
                                batchId
                        )

                        .createdAt(
                                LocalDateTime.now()
                        )

                        .build();

        snapshotRepo.save(snapshot);
    }


    private void createLog(
            BeneficiaryPayloadDTO dto,
            String batchId,
            OperationType operationType,
            SyncStatus syncStatus,
            String remarks
    ) {

        BeneficiarySyncLog log =
                BeneficiarySyncLog.builder()

                        .memberId(
                                dto.getMemberId()
                        )

                        .batchId(
                                batchId
                        )

                        .operationType(
                                operationType
                        )

                        .status(
                                syncStatus
                        )

                        .message(
                                remarks
                        )

                        .processedAt(
                                LocalDateTime.now()
                        )

                        .build();

        logRepo.save(log);
    }
}
