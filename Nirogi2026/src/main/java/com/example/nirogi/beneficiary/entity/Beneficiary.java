package com.example.nirogi.beneficiary.entity;

import java.time.LocalDate;
import java.time.LocalDateTime;
import lombok.*;
import javax.persistence.*;


@Entity
@Table(
        name = "beneficiary",
        indexes = {

                @Index(
                        name = "idx_member_id",
                        columnList = "memberId"
                ),

                @Index(
                        name = "idx_ppp_id",
                        columnList = "pppId"
                ),

                // Added Phase 2 Step 2: supports the name-prefix + mobile search path.
                @Index(
                        name = "idx_mobile_no",
                        columnList = "mobileNo"
                ),

                // Supports the Nodal Officer family-list export (district + income-band filter
                // over the full 2+ crore table). DEV/PROD (no ddl-auto) must also run
                // db/migration/V3__family_export_index.sql.
                @Index(
                        name = "idx_beneficiary_district_income",
                        columnList = "district, income"
                )
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Beneficiary {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, nullable = false)
    private String memberId;

    private String pppId;

    private String firstName;

    private String lastName;

    private String fatherHusbandFirstname;

    private String fatherHusbandLastname;

    private String blockTownCity;

    private String wardVillage;

    private String district;

    private String districtLgd;

    private String blockLgd;

    private String wardLgd;

    private Double income;

    private Integer age;

    private LocalDate dateOfBirth;

    private String gender;

    private String mobileNo;

    @Column(length = 2000)
    private String address;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;
}