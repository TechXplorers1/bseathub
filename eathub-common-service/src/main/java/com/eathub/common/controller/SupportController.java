package com.eathub.common.controller;

import com.eathub.common.dto.SupportDTO.SupportRequest;
import com.eathub.common.dto.SupportDTO.SupportTicketResponse;
import com.eathub.common.service.SupportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/v1/support")
@RequiredArgsConstructor
public class SupportController {

    private final SupportService supportService;

    @PostMapping("/issues")
    public ResponseEntity<SupportTicketResponse> submitIssue(@RequestBody SupportRequest request) {
        SupportTicketResponse response = supportService.submitIssue(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/issues/partner/{partnerId}")
    public ResponseEntity<List<SupportTicketResponse>> getPartnerIssues(@PathVariable String partnerId) {
        return ResponseEntity.ok(supportService.getTicketsByPartner(partnerId));
    }

    @GetMapping("/issues/sender")
    public ResponseEntity<List<SupportTicketResponse>> getSenderIssues(@RequestParam String email) {
        return ResponseEntity.ok(supportService.getTicketsBySenderEmail(email));
    }
}
