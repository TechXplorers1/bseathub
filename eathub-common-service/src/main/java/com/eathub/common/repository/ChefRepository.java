package com.eathub.common.repository;

import com.eathub.common.dto.ChefSummaryProjection;
import com.eathub.common.entity.Chef;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

@Repository
public interface ChefRepository extends JpaRepository<Chef, String> {
    @Query("SELECT c FROM Chef c LEFT JOIN FETCH c.address LEFT JOIN FETCH c.legalProfile LEFT JOIN FETCH c.owner WHERE c.owner.id = :ownerId")
    Optional<Chef> findByOwnerId(@Param("ownerId") String ownerId);

    @Query("SELECT c FROM Chef c LEFT JOIN FETCH c.address LEFT JOIN FETCH c.legalProfile LEFT JOIN FETCH c.owner WHERE c.slug = :slug")
    Optional<Chef> findBySlug(@Param("slug") String slug);

    @Query("SELECT c FROM Chef c LEFT JOIN FETCH c.address LEFT JOIN FETCH c.legalProfile LEFT JOIN FETCH c.owner WHERE c.id = :id")
    Optional<Chef> findByIdWithDetails(@Param("id") String id);

    @Query("""
        SELECT new com.eathub.common.dto.ChefSummaryProjection(
            c.id, o.id, c.name, c.bio, c.experience, c.avatarUrl, c.coverImageId,
            c.rating, c.reviewsCount, c.slug, c.specialty, c.isActive, c.workingHours,
            c.fullName, c.cuisines, c.deliveryAvailability, c.basePrice, c.workType, c.socialLinks,
            a.addressLine1, a.addressLine2, a.city, a.state, a.postalCode, a.country,
            a.latitude, a.longitude
        )
        FROM Chef c
        LEFT JOIN c.owner o
        LEFT JOIN c.address a
    """)
    List<ChefSummaryProjection> findAllForSummary();

    @Query("SELECT c FROM Chef c LEFT JOIN FETCH c.address LEFT JOIN FETCH c.legalProfile LEFT JOIN FETCH c.owner")
    List<Chef> findAllWithDetails();

    @Query("SELECT c FROM Chef c LEFT JOIN FETCH c.address LEFT JOIN FETCH c.owner")
    List<Chef> findAllForDiscovery();

    @Query("""
        SELECT new com.eathub.common.dto.ChefSummaryProjection(
            c.id, o.id, c.name, c.bio, c.experience, c.avatarUrl, c.coverImageId,
            c.rating, c.reviewsCount, c.slug, c.specialty, c.isActive, c.workingHours,
            c.fullName, c.cuisines, c.deliveryAvailability, c.basePrice, c.workType, c.socialLinks,
            a.addressLine1, a.addressLine2, a.city, a.state, a.postalCode, a.country,
            a.latitude, a.longitude
        )
        FROM Chef c
        LEFT JOIN c.owner o
        LEFT JOIN c.address a
        WHERE LOWER(c.name) LIKE LOWER(CONCAT('%', :title, '%'))
           OR LOWER(c.bio) LIKE LOWER(CONCAT('%', :title, '%'))
           OR LOWER(c.cuisines) LIKE LOWER(CONCAT('%', :title, '%'))
    """)
    List<ChefSummaryProjection> findChefsByCategorySummary(@Param("title") String title);

    @Query("""
        SELECT c FROM Chef c 
        WHERE LOWER(c.name) LIKE LOWER(CONCAT('%', :title, '%'))
           OR LOWER(c.bio) LIKE LOWER(CONCAT('%', :title, '%'))
           OR LOWER(c.cuisines) LIKE LOWER(CONCAT('%', :title, '%'))
    """)
    List<Chef> findChefsByCategory(@Param("title") String title);

    @Query("""
        SELECT c FROM Chef c
        WHERE c.avatarUrl LIKE 'data:image/%'
           OR c.coverImageId LIKE 'data:image/%'
           OR (c.avatarUrl LIKE '%/uploads/images/%' AND c.avatarUrl NOT LIKE '%/api/uploads/images/%')
           OR (c.coverImageId LIKE '%/uploads/images/%' AND c.coverImageId NOT LIKE '%/api/uploads/images/%')
    """)
    List<Chef> findWithUnmigratedImages();

    @Query("SELECT c FROM Chef c LEFT JOIN FETCH c.address a WHERE a IS NULL OR a.latitude IS NULL OR a.longitude IS NULL")
    List<Chef> findWithMissingCoordinates();
}