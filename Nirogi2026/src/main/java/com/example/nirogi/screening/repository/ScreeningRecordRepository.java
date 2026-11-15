package com.example.nirogi.screening.repository;


import com.example.nirogi.screening.entity.ScreeningRecord;
import com.example.nirogi.screening.enums.ScreeningStatus;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Optional;

public interface ScreeningRecordRepository
        extends JpaRepository<ScreeningRecord, Long> {

    Optional<ScreeningRecord>
    findByReferenceId(String referenceId);

    boolean existsByBeneficiaryIdAndStatusAndScreeningDateAfter(
            Long beneficiaryId,
            ScreeningStatus status,
            LocalDateTime date
    );

    /**
     * True when ANY screening (regardless of status) exists for this beneficiary
     * after the given date. Used to enforce the 2-year re-screening window.
     */
    boolean existsByBeneficiaryIdAndScreeningDateAfter(
            Long beneficiaryId,
            LocalDateTime date
    );

    /** All screenings for a beneficiary, newest first — used for the history modal. */
    java.util.List<ScreeningRecord>
    findByBeneficiaryIdOrderByScreeningDateDesc(Long beneficiaryId);
}
