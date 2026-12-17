package com.eathub.common.service;

import com.eathub.common.dto.SupportDTO.SupportRequest;
import com.eathub.common.dto.SupportDTO.SupportTicketResponse;
import com.eathub.common.entity.SupportTicket;
import com.eathub.common.repository.SupportTicketRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SupportService {

    private final SupportTicketRepository supportTicketRepository;
    private final JavaMailSender mailSender;

    @Value("${spring.mail.username}")
    private String fromEmail;

    @Value("${support.admin-email:${spring.mail.username}}")
    private String adminEmail;

    @Transactional
    public SupportTicketResponse submitIssue(SupportRequest request) {
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Support request body is required");
        }
        String subject = trimToNull(request.getSubject());
        String description = trimToNull(request.getDescription());
        String senderEmail = trimToNull(request.getSenderEmail());

        if (subject == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Subject is required");
        }
        if (description == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Issue description is required");
        }
        if (senderEmail == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Your contact email is required");
        }

        String category = defaultIfBlank(request.getCategory(), "General");
        String priority = defaultIfBlank(request.getPriority(), "Medium");
        String partnerType = defaultIfBlank(request.getPartnerType(), "Partner");
        String partnerName = defaultIfBlank(request.getPartnerName(), "Unknown Partner");
        String senderName = defaultIfBlank(request.getSenderName(), partnerName);
        String senderPhone = trimToNull(request.getSenderPhone());
        String orderReference = trimToNull(request.getOrderReference());

        SupportTicket ticket = SupportTicket.builder()
                .partnerType(partnerType)
                .partnerId(trimToNull(request.getPartnerId()))
                .partnerName(partnerName)
                .senderName(senderName)
                .senderEmail(senderEmail)
                .senderPhone(senderPhone)
                .category(category)
                .priority(priority)
                .subject(subject)
                .description(description)
                .orderReference(orderReference)
                .adminEmail(adminEmail)
                .status("OPEN")
                .emailSent(false)
                .createdAt(LocalDateTime.now())
                .build();

        SupportTicket saved = supportTicketRepository.save(ticket);

        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(fromEmail);
            message.setTo(adminEmail);
            message.setReplyTo(senderEmail);
            message.setSubject(String.format("[EatHub Support][%s][%s] %s", priority, category, subject));
            message.setText(buildEmailBody(saved));

            mailSender.send(message);
            saved.setEmailSent(true);
            saved.setEmailError(null);
        } catch (Exception e) {
            saved.setEmailSent(false);
            saved.setEmailError(e.getMessage() != null ? e.getMessage() : "SMTP email dispatch failed");
            System.err.println("Support ticket #" + saved.getId() + " saved, but email failed: " + saved.getEmailError());
        }

        saved = supportTicketRepository.save(saved);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<SupportTicketResponse> getTicketsByPartner(String partnerId) {
        return supportTicketRepository.findTop25ByPartnerIdOrderByCreatedAtDesc(partnerId)
                .stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<SupportTicketResponse> getTicketsBySenderEmail(String email) {
        return supportTicketRepository.findTop25BySenderEmailOrderByCreatedAtDesc(email)
                .stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    private String buildEmailBody(SupportTicket ticket) {
        StringBuilder sb = new StringBuilder();
        sb.append("A partner submitted an issue from the EatHub Dashboard.\n\n");
        sb.append("Ticket ID: ").append(ticket.getId()).append("\n");
        sb.append("Partner Type: ").append(ticket.getPartnerType()).append("\n");
        sb.append("Partner Name: ").append(ticket.getPartnerName()).append("\n");
        if (ticket.getPartnerId() != null) {
            sb.append("Partner ID: ").append(ticket.getPartnerId()).append("\n");
        }
        sb.append("Submitted By: ").append(ticket.getSenderName()).append(" <").append(ticket.getSenderEmail()).append(">\n");
        if (ticket.getSenderPhone() != null) {
            sb.append("Phone: ").append(ticket.getSenderPhone()).append("\n");
        }
        sb.append("Category: ").append(ticket.getCategory()).append("\n");
        sb.append("Priority: ").append(ticket.getPriority()).append("\n");
        if (ticket.getOrderReference() != null) {
            sb.append("Order / Booking Ref: ").append(ticket.getOrderReference()).append("\n");
        }
        sb.append("Submitted At: ").append(ticket.getCreatedAt()).append("\n\n");
        sb.append("Subject: ").append(ticket.getSubject()).append("\n");
        sb.append("--------------------------------------------------\n");
        sb.append(ticket.getDescription()).append("\n");
        sb.append("--------------------------------------------------\n");
        return sb.toString();
    }

    private SupportTicketResponse toResponse(SupportTicket ticket) {
        return SupportTicketResponse.builder()
                .id(ticket.getId())
                .partnerType(ticket.getPartnerType())
                .partnerId(ticket.getPartnerId())
                .partnerName(ticket.getPartnerName())
                .senderName(ticket.getSenderName())
                .senderEmail(ticket.getSenderEmail())
                .senderPhone(ticket.getSenderPhone())
                .category(ticket.getCategory())
                .priority(ticket.getPriority())
                .subject(ticket.getSubject())
                .description(ticket.getDescription())
                .orderReference(ticket.getOrderReference())
                .adminEmail(ticket.getAdminEmail())
                .status(ticket.getStatus())
                .emailSent(Boolean.TRUE.equals(ticket.getEmailSent()))
                .emailError(ticket.getEmailError())
                .createdAt(ticket.getCreatedAt())
                .build();
    }

    private String trimToNull(String val) {
        if (val == null) return null;
        String trimmed = val.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private String defaultIfBlank(String val, String fallback) {
        String trimmed = trimToNull(val);
        return trimmed != null ? trimmed : fallback;
    }
}
