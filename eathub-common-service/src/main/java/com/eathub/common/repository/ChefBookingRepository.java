package com.eathub.common.repository;

import com.eathub.common.entity.ChefBooking;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ChefBookingRepository extends JpaRepository<ChefBooking, String> {
    @EntityGraph(attributePaths = {"customer", "chef", "service"})
    List<ChefBooking> findTop50ByChef_Id(String chefId);

    @EntityGraph(attributePaths = {"customer", "chef", "service"})
    List<ChefBooking> findTop50ByCustomer_Id(String customerId);

    @EntityGraph(attributePaths = {"customer", "chef", "service"})
    List<ChefBooking> findTop50ByChef_IdOrderByEventDateDesc(String chefId);

    @EntityGraph(attributePaths = {"customer", "chef", "service"})
    List<ChefBooking> findTop50ByChef_IdOrderByCreatedAtDesc(String chefId);

    @EntityGraph(attributePaths = {"customer", "chef", "service"})
    List<ChefBooking> findTop50ByCustomer_IdOrderByCreatedAtDesc(String customerId);

    @EntityGraph(attributePaths = {"customer", "chef", "service"})
    List<ChefBooking> findTop200ByOrderByCreatedAtDesc();
}
