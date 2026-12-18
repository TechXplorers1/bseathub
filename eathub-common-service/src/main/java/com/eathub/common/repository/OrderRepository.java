package com.eathub.common.repository;

import com.eathub.common.entity.Order;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface OrderRepository extends JpaRepository<Order, String> {
    @EntityGraph(attributePaths = {"customer", "restaurant", "homeFoodProvider", "items"})
    List<Order> findTop50ByCustomer_IdOrderByOrderPlacedAtDesc(String customerId);

    @EntityGraph(attributePaths = {"customer", "restaurant", "homeFoodProvider", "items"})
    List<Order> findTop50ByRestaurant_IdOrderByOrderPlacedAtDesc(String restaurantId);

    @EntityGraph(attributePaths = {"customer", "restaurant", "homeFoodProvider", "items"})
    List<Order> findTop50ByHomeFoodProvider_IdOrderByOrderPlacedAtDesc(String homeFoodProviderId);

    @EntityGraph(attributePaths = {"customer", "restaurant", "homeFoodProvider", "items"})
    List<Order> findTop200ByOrderByOrderPlacedAtDesc();

    @EntityGraph(attributePaths = {"customer", "restaurant", "homeFoodProvider", "items"})
    Optional<Order> findWithDetailsById(String id);

    @Query("SELECT DISTINCT o.customer.id FROM Order o WHERE o.restaurant.id = :restaurantId AND o.customer IS NOT NULL")
    List<String> findDistinctCustomerIdsByRestaurantId(@Param("restaurantId") String restaurantId);

    @Query("SELECT DISTINCT o.customer.id FROM Order o WHERE o.homeFoodProvider.id = :providerId AND o.customer IS NOT NULL")
    List<String> findDistinctCustomerIdsByHomeFoodProviderId(@Param("providerId") String providerId);
}
