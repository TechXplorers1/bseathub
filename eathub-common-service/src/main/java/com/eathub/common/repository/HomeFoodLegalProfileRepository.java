package com.eathub.common.repository;

import com.eathub.common.entity.HomeFoodLegalProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;
import java.util.Optional;

public interface HomeFoodLegalProfileRepository extends JpaRepository<HomeFoodLegalProfile, String> {
    Optional<HomeFoodLegalProfile> findByHomeFoodProvider_Id(String homeFoodId);

    @Query("""
        SELECT lp FROM HomeFoodLegalProfile lp
        WHERE lp.idProofUrl LIKE 'data:%'
           OR lp.hygieneCertificateUrl LIKE 'data:%'
           OR lp.menuUrl LIKE 'data:%'
    """)
    List<HomeFoodLegalProfile> findWithBase64Documents();
}
