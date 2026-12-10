package com.example.nirogi.beneficiary.repository;

import com.example.nirogi.beneficiary.dto.BeneficiarySearchResponseDTO;
import com.example.nirogi.beneficiary.entity.Beneficiary;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface BeneficiarySearchRepository
        extends JpaRepository<Beneficiary, Long> {

    /*
        SEARCH BY PPP ID
     */

    @Query(
            "SELECT b " +
            "FROM Beneficiary b " +
            "WHERE " +
            "(:districtId IS NULL " +
            "OR b.district = :districtId) " +
            "AND " +
            "b.pppId = :pppId"
    )
    List<Beneficiary> searchByPppId(

            @Param("districtId")
            String districtId,

            @Param("pppId")
            String pppId
    );


    /*
        SEARCH BY NAME + MOBILE
     */

    @Query(
            "SELECT b " +
            "FROM Beneficiary b " +
            "WHERE " +
            "(:districtId IS NULL " +
            "OR b.district = :districtId) " +
            "AND " +
            "LOWER(b.firstName) " +
            "LIKE LOWER(CONCAT('%', :firstName, '%')) " +
            "AND " +
            "b.mobileNo = :mobileNo"
    )
    List<Beneficiary> searchByNameAndMobile(

            @Param("districtId")
            String districtId,

            @Param("firstName")
            String firstName,

            @Param("mobileNo")
            String mobileNo
    );


    /* =====================================================================
       Phase 2 Step 2 - paginated, DTO-projection variants.
       These select ONLY the columns the response needs (constructor
       expression = no SELECT *), return a bounded page, and rely on
       indexed predicates. Prefer these over the List<Beneficiary> methods
       above (kept for backward compatibility).
       ===================================================================== */

    /**
     * Paged search by exact PPP id (optionally scoped to a district).
     * pppId is indexed (idx_ppp_id) so this is a selective lookup; offset
     * pagination over the small matching set is safe.
     */
    @Query(value =
            "SELECT new com.example.nirogi.beneficiary.dto.BeneficiarySearchResponseDTO(" +
            "  b.id, b.memberId, b.pppId, b.firstName, b.lastName, b.fatherHusbandFirstname, " +
            "  b.dateOfBirth, b.gender, b.mobileNo, b.district, b.income, " +
            "  (SELECT MAX(sr.screeningDate) FROM ScreeningRecord sr WHERE sr.beneficiaryId = b.id)) " +
            "FROM Beneficiary b " +
            "WHERE (:districtId IS NULL OR b.district = :districtId) " +
            "  AND b.pppId = :pppId " +
            "ORDER BY b.id ASC",
            countQuery =
            "SELECT COUNT(b) FROM Beneficiary b " +
            "WHERE (:districtId IS NULL OR b.district = :districtId) " +
            "  AND b.pppId = :pppId")
    Page<BeneficiarySearchResponseDTO> searchByPppIdPaged(
            @Param("districtId") String districtId,
            @Param("pppId") String pppId,
            Pageable pageable);

    /**
     * Paged search by name PREFIX + exact mobile. The prefix form
     * ({@code firstName LIKE 'abc%'}) is sargable and can use an index on
     * first_name, unlike the previous leading-wildcard ('%abc%') scan.
     */
    @Query(value =
            "SELECT new com.example.nirogi.beneficiary.dto.BeneficiarySearchResponseDTO(" +
            "  b.id, b.memberId, b.pppId, b.firstName, b.lastName, b.fatherHusbandFirstname, " +
            "  b.dateOfBirth, b.gender, b.mobileNo, b.district, b.income, " +
            "  (SELECT MAX(sr.screeningDate) FROM ScreeningRecord sr WHERE sr.beneficiaryId = b.id)) " +
            "FROM Beneficiary b " +
            "WHERE (:districtId IS NULL OR b.district = :districtId) " +
            "  AND b.mobileNo = :mobileNo " +
            "  AND LOWER(b.firstName) LIKE LOWER(CONCAT(:firstNamePrefix, '%')) " +
            "ORDER BY b.id ASC",
            countQuery =
            "SELECT COUNT(b) FROM Beneficiary b " +
            "WHERE (:districtId IS NULL OR b.district = :districtId) " +
            "  AND b.mobileNo = :mobileNo " +
            "  AND LOWER(b.firstName) LIKE LOWER(CONCAT(:firstNamePrefix, '%'))")
    Page<BeneficiarySearchResponseDTO> searchByNamePrefixAndMobilePaged(
            @Param("districtId") String districtId,
            @Param("firstNamePrefix") String firstNamePrefix,
            @Param("mobileNo") String mobileNo,
            Pageable pageable);

    /** All members of a family (same PPP id) - indexed equality, small result set. */
    @Query(
            "SELECT new com.example.nirogi.beneficiary.dto.BeneficiarySearchResponseDTO(" +
            "  b.id, b.memberId, b.pppId, b.firstName, b.lastName, b.fatherHusbandFirstname, " +
            "  b.dateOfBirth, b.gender, b.mobileNo, b.district, b.income, " +
            "  (SELECT MAX(sr.screeningDate) FROM ScreeningRecord sr WHERE sr.beneficiaryId = b.id)) " +
            "FROM Beneficiary b " +
            "WHERE b.pppId = :pppId " +
            "ORDER BY b.id ASC")
    List<BeneficiarySearchResponseDTO> findFamilyByPppId(@Param("pppId") String pppId);

    /**
     * Keyset (cursor) browse of the full table ordered by primary key.
     * {@code WHERE b.id > :cursor ORDER BY b.id} walks the PK index with no
     * OFFSET, so page N costs the same as page 1 even at 2+ crore rows.
     * Pass cursor = null (or 0) for the first page; pass {@code limit + 1} as
     * the page size at the caller to detect "has next".
     */
    @Query(
            "SELECT new com.example.nirogi.beneficiary.dto.BeneficiarySearchResponseDTO(" +
            "  b.id, b.memberId, b.pppId, b.firstName, b.lastName, b.fatherHusbandFirstname, " +
            "  b.dateOfBirth, b.gender, b.mobileNo, b.district, b.income, " +
            "  (SELECT MAX(sr.screeningDate) FROM ScreeningRecord sr WHERE sr.beneficiaryId = b.id)) " +
            "FROM Beneficiary b " +
            "WHERE (:cursor IS NULL OR b.id > :cursor) " +
            "ORDER BY b.id ASC")
    List<BeneficiarySearchResponseDTO> browseAfterId(
            @Param("cursor") Long cursor,
            Pageable pageable);
}