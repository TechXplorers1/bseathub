package com.eathub.common.repository;

import com.eathub.common.entity.ChefLegalProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;
import java.util.Optional;

public interface ChefLegalProfileRepository extends JpaRepository<ChefLegalProfile, String> {
    Optional<ChefLegalProfile> findByChef_Id(String chefId);

    @Query("""
        SELECT lp FROM ChefLegalProfile lp
        WHERE lp.idProofUrl LIKE 'data:%'
           OR lp.foodSafetyCertUrl LIKE 'data:%'
           OR lp.culinaryDiplomaUrl LIKE 'data:%'
    """)
    List<ChefLegalProfile> findWithBase64Documents();
}
