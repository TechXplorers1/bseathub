package com.eathub.common.repository;

import com.eathub.common.entity.SupportTicket;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface SupportTicketRepository extends JpaRepository<SupportTicket, String> {
    List<SupportTicket> findTop25ByPartnerIdOrderByCreatedAtDesc(String partnerId);
    List<SupportTicket> findTop25BySenderEmailOrderByCreatedAtDesc(String senderEmail);
}
