package com.eathub.common.repository;

import com.eathub.common.dto.RestaurantSummaryProjection;
import com.eathub.common.entity.Restaurant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;
import java.util.Optional;

@Repository
public interface RestaurantRepository extends JpaRepository<Restaurant, String> {
    @Query("SELECT r FROM Restaurant r LEFT JOIN FETCH r.address LEFT JOIN FETCH r.legalProfile LEFT JOIN FETCH r.owner WHERE r.slug = :slug")
    Optional<Restaurant> findBySlug(@Param("slug") String slug);

    @Query("SELECT r FROM Restaurant r LEFT JOIN FETCH r.address LEFT JOIN FETCH r.legalProfile LEFT JOIN FETCH r.owner WHERE r.id = :id")
    Optional<Restaurant> findByIdWithDetails(@Param("id") String id);

    @Query("SELECT r FROM Restaurant r LEFT JOIN FETCH r.address LEFT JOIN FETCH r.legalProfile LEFT JOIN FETCH r.owner WHERE r.owner.id = :ownerId")
    Optional<Restaurant> findByOwnerId(@Param("ownerId") String ownerId);

    @Query("""
        SELECT new com.eathub.common.dto.RestaurantSummaryProjection(
            r.id, o.id, r.name, r.description, r.cuisine, r.type, r.slug,
            r.rating, r.reviewsCount, r.isOpen, r.workingHours, r.businessModel,
            r.avgDeliveryTime, r.baseDeliveryFee, r.imageId, r.coverImageId,
            a.addressLine1, a.addressLine2, a.city, a.state, a.postalCode, a.country,
            a.latitude, a.longitude
        )
        FROM Restaurant r
        LEFT JOIN r.owner o
        LEFT JOIN r.address a
    """)
    List<RestaurantSummaryProjection> findAllForSummary();

    @Query("SELECT r FROM Restaurant r LEFT JOIN FETCH r.address LEFT JOIN FETCH r.legalProfile LEFT JOIN FETCH r.owner")
    List<Restaurant> findAllWithDetails();

    @Query("SELECT r FROM Restaurant r LEFT JOIN FETCH r.address LEFT JOIN FETCH r.owner")
    List<Restaurant> findAllForDiscovery();

    @Query("""
        SELECT r FROM Restaurant r
        WHERE r.imageId LIKE 'data:image/%'
           OR r.coverImageId LIKE 'data:image/%'
           OR (r.imageId LIKE '%/uploads/images/%' AND r.imageId NOT LIKE '%/api/uploads/images/%')
           OR (r.coverImageId LIKE '%/uploads/images/%' AND r.coverImageId NOT LIKE '%/api/uploads/images/%')
    """)
    List<Restaurant> findWithUnmigratedImages();

    @Query("SELECT r FROM Restaurant r LEFT JOIN FETCH r.address a WHERE a IS NULL OR a.latitude IS NULL OR a.longitude IS NULL")
    List<Restaurant> findWithMissingCoordinates();
}
