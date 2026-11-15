package com.example.nirogi.masterdata.repository;



import com.example.nirogi.masterdata.entity.FacilityType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;


@Repository
public interface FacilityTypeRepository
        extends JpaRepository<FacilityType, Long> {

	 	boolean existsByNameIgnoreCase(String name);

	    long count();

	    Optional<FacilityType> findByCodeIgnoreCase(String code);

//	    boolean existsByDistrictCode(String code);
}
