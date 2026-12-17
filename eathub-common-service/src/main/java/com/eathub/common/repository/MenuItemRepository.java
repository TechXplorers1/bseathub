package com.eathub.common.repository;

import com.eathub.common.entity.HomeFoodProvider;
import com.eathub.common.entity.MenuItem;
import com.eathub.common.entity.Restaurant;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface MenuItemRepository extends JpaRepository<MenuItem, String> {

    @Query("SELECT mi FROM MenuItem mi LEFT JOIN FETCH mi.category LEFT JOIN FETCH mi.offer LEFT JOIN FETCH mi.restaurant WHERE mi.restaurant.id = :restaurantId")
    List<MenuItem> findByRestaurantId(@Param("restaurantId") String restaurantId);

    @Query("SELECT mi FROM MenuItem mi LEFT JOIN FETCH mi.category LEFT JOIN FETCH mi.offer LEFT JOIN FETCH mi.homeFood WHERE mi.homeFood.id = :homeFoodId")
    List<MenuItem> findByHomeFood_Id(@Param("homeFoodId") String homeFoodId);

    @Query("SELECT mi FROM MenuItem mi LEFT JOIN FETCH mi.category LEFT JOIN FETCH mi.offer LEFT JOIN FETCH mi.homeFood WHERE mi.homeFood.id = :homeFoodId")
    List<MenuItem> findByHomeFoodIdEager(@Param("homeFoodId") String homeFoodId);

    @Query("SELECT mi FROM MenuItem mi LEFT JOIN FETCH mi.category c LEFT JOIN FETCH mi.offer LEFT JOIN FETCH mi.restaurant WHERE mi.restaurant.id = :restaurantId AND LOWER(c.title) = LOWER(:title)")
    List<MenuItem> findByRestaurantIdAndCategory_TitleIgnoreCase(@Param("restaurantId") String restaurantId, @Param("title") String title);

    @Query("""
        SELECT mi FROM MenuItem mi
        JOIN FETCH mi.offer o
        LEFT JOIN FETCH mi.category
        LEFT JOIN FETCH mi.restaurant
        LEFT JOIN FETCH mi.homeFood
        WHERE o.isActive = true
          AND (mi.status IS NULL OR LOWER(TRIM(mi.status)) <> 'out of stock')
          AND (:offerType IS NULL OR :offerType = '' OR o.type = :offerType)
    """)
    List<MenuItem> findActiveItemsOnOffer(@Param("offerType") String offerType);

    @Query("""
        SELECT mi FROM MenuItem mi
        LEFT JOIN FETCH mi.category c
        LEFT JOIN FETCH mi.offer
        LEFT JOIN FETCH mi.restaurant r
        LEFT JOIN FETCH mi.homeFood hf
        WHERE (mi.status IS NULL OR LOWER(TRIM(mi.status)) <> 'out of stock')
          AND (
              LOWER(mi.name) LIKE LOWER(CONCAT('%', :query, '%'))
              OR LOWER(mi.description) LIKE LOWER(CONCAT('%', :query, '%'))
              OR LOWER(c.title) LIKE LOWER(CONCAT('%', :query, '%'))
          )
    """)
    List<MenuItem> searchCatalogItems(@Param("query") String query, Pageable pageable);

    @Query("""
        SELECT mi FROM MenuItem mi
        WHERE mi.imageId LIKE 'data:image/%'
           OR (mi.imageId LIKE '%/uploads/images/%' AND mi.imageId NOT LIKE '%/api/uploads/images/%')
    """)
    List<MenuItem> findWithUnmigratedImages();

    // Discovery Queries - Uses JOIN FETCH to ensure provider info is available for the frontend mapping
    
    @Query("""
                SELECT DISTINCT r FROM Restaurant r
                LEFT JOIN FETCH r.address
                LEFT JOIN FETCH r.owner
                JOIN r.menuCategories c
                JOIN c.items mi
                WHERE (LOWER(c.title) LIKE LOWER(CONCAT('%', :title, '%'))
                   OR LOWER(mi.name) LIKE LOWER(CONCAT('%', :title, '%'))
                   OR LOWER(mi.description) LIKE LOWER(CONCAT('%', :title, '%')))
            """)
    List<Restaurant> findRestaurantsByCategory(@Param("title") String title);

    @Query("""
                SELECT DISTINCT hf FROM HomeFoodProvider hf
                LEFT JOIN FETCH hf.address
                LEFT JOIN FETCH hf.owner
                JOIN hf.categories c
                JOIN c.items mi
                WHERE (LOWER(c.title) LIKE LOWER(CONCAT('%', :title, '%'))
                   OR LOWER(mi.name) LIKE LOWER(CONCAT('%', :title, '%'))
                   OR LOWER(mi.description) LIKE LOWER(CONCAT('%', :title, '%')))
            """)
    List<HomeFoodProvider> findHomeFoodProvidersByCategory(@Param("title") String title);

    @Query("""
                SELECT mi FROM MenuItem mi
                LEFT JOIN FETCH mi.category c
                LEFT JOIN FETCH mi.offer
                LEFT JOIN FETCH mi.restaurant r
                LEFT JOIN FETCH mi.homeFood hf
                WHERE (LOWER(c.title) LIKE LOWER(CONCAT('%', :title, '%'))
                   OR LOWER(mi.name) LIKE LOWER(CONCAT('%', :title, '%'))
                   OR LOWER(mi.description) LIKE LOWER(CONCAT('%', :title, '%')))
            """)
    List<MenuItem> findMenuItemsByCategory(@Param("title") String title);
}