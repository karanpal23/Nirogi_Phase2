package com.example.nirogi.beneficiary.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.example.nirogi.beneficiary.entity.Beneficiary;

public interface BeneficiaryRepository
extends JpaRepository<Beneficiary, Long> {

    Optional<Beneficiary> findByMemberId(String memberId);

    /** Uses idx_beneficiary_district_income (district is the leading column). */
    long countByDistrict(String district);

    /**
     * Number of distinct PPP families (distinct non-empty {@code pppId}) statewide.
     * Beneficiaries sharing a {@code pppId} belong to the same family.
     */
    @Query("SELECT COUNT(DISTINCT b.pppId) FROM Beneficiary b " +
           "WHERE b.pppId IS NOT NULL AND b.pppId <> ''")
    long countDistinctFamilies();

    /** Same as {@link #countDistinctFamilies()} restricted to a single district. */
    @Query("SELECT COUNT(DISTINCT b.pppId) FROM Beneficiary b " +
           "WHERE b.district = :district AND b.pppId IS NOT NULL AND b.pppId <> ''")
    long countDistinctFamiliesByDistrict(@Param("district") String district);
}
