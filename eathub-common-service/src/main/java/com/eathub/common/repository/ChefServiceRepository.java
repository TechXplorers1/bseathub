package com.eathub.common.repository;

import com.eathub.common.entity.ChefService;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface ChefServiceRepository extends JpaRepository<ChefService, String> {
    List<ChefService> findByChef_Id(String chefId);

    @Query("""
        SELECT cs FROM ChefService cs
        WHERE cs.imageId LIKE 'data:image/%'
           OR (cs.imageId LIKE '%/uploads/images/%' AND cs.imageId NOT LIKE '%/api/uploads/images/%')
    """)
    List<ChefService> findWithUnmigratedImages();
}
