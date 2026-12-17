package com.eathub.common.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

public class SupportDTO {

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class SupportRequest {
        private String partnerType;
        private String partnerId;
        private String partnerName;
        private String senderName;
        private String senderEmail;
        private String senderPhone;
        private String category;
        private String priority;
        private String subject;
        private String description;
        private String orderReference;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class SupportTicketResponse {
        private String id;
        private String partnerType;
        private String partnerId;
        private String partnerName;
        private String senderName;
        private String senderEmail;
        private String senderPhone;
        private String category;
        private String priority;
        private String subject;
        private String description;
        private String orderReference;
        private String adminEmail;
        private String status;
        private boolean emailSent;
        private String emailError;
        private LocalDateTime createdAt;
    }
}
