package com.eathub.common.repository;

import com.eathub.common.dto.HomeFoodSummaryProjection;
import com.eathub.common.entity.HomeFoodProvider;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import org.springframework.data.jpa.repository.Query;
import java.util.List;
import java.util.Optional;

@Repository
public interface HomeFoodProviderRepository extends JpaRepository<HomeFoodProvider, String> {
    @Query("SELECT h FROM HomeFoodProvider h LEFT JOIN FETCH h.address LEFT JOIN FETCH h.legalProfile LEFT JOIN FETCH h.owner WHERE h.slug = :slug")
    Optional<HomeFoodProvider> findBySlug(@Param("slug") String slug);

    @Query("SELECT h FROM HomeFoodProvider h LEFT JOIN FETCH h.address LEFT JOIN FETCH h.legalProfile LEFT JOIN FETCH h.owner WHERE h.id = :id")
    Optional<HomeFoodProvider> findByIdWithDetails(@Param("id") String id);

    @Query("SELECT h FROM HomeFoodProvider h LEFT JOIN FETCH h.address LEFT JOIN FETCH h.legalProfile LEFT JOIN FETCH h.owner WHERE h.owner.id = :ownerId")
    Optional<HomeFoodProvider> findByOwnerId(@Param("ownerId") String ownerId);

    @Query("""
        SELECT new com.eathub.common.dto.HomeFoodSummaryProjection(
            h.id, o.id, h.brandName, h.description, h.foodType, h.slug,
            h.rating, h.cuisines, h.reviewsCount, h.avgDeliveryTime, h.baseDeliveryFee,
            h.isActive, h.operationalStatus, h.workingHours, h.imageId, h.coverImageId,
            h.fullName, h.specialtyDishes, h.deliveryAvailability,
            a.addressLine1, a.addressLine2, a.city, a.state, a.postalCode, a.country,
            a.latitude, a.longitude
        )
        FROM HomeFoodProvider h
        LEFT JOIN h.owner o
        LEFT JOIN h.address a
        WHERE h.isActive = true
    """)
    List<HomeFoodSummaryProjection> findAllForSummary();

    @Query("SELECT h FROM HomeFoodProvider h LEFT JOIN FETCH h.address LEFT JOIN FETCH h.legalProfile LEFT JOIN FETCH h.owner")
    List<HomeFoodProvider> findAllWithDetails();

    @Query("SELECT h FROM HomeFoodProvider h LEFT JOIN FETCH h.address LEFT JOIN FETCH h.owner")
    List<HomeFoodProvider> findAllForDiscovery();

    @Query("""
        SELECT h FROM HomeFoodProvider h
        WHERE h.imageId LIKE 'data:image/%'
           OR h.coverImageId LIKE 'data:image/%'
           OR (h.imageId LIKE '%/uploads/images/%' AND h.imageId NOT LIKE '%/api/uploads/images/%')
           OR (h.coverImageId LIKE '%/uploads/images/%' AND h.coverImageId NOT LIKE '%/api/uploads/images/%')
    """)
    List<HomeFoodProvider> findWithUnmigratedImages();

    @Query("SELECT h FROM HomeFoodProvider h LEFT JOIN FETCH h.address a WHERE a IS NULL OR a.latitude IS NULL OR a.longitude IS NULL")
    List<HomeFoodProvider> findWithMissingCoordinates();
}
