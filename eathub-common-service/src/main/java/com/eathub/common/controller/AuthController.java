package com.eathub.common.controller;

import com.eathub.common.dto.AuthDTOs.*;
import com.eathub.common.entity.User;
import com.eathub.common.service.AuthService;
import com.eathub.common.service.UserService;
import lombok.RequiredArgsConstructor;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1/auth")
@RequiredArgsConstructor

public class AuthController {

    private final AuthService authService;
    private final UserService userService;

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody RegisterRequest request) {
        return ResponseEntity.ok(authService.register(request));
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest request) {
        try {
            return ResponseEntity.ok(authService.login(request));
        } catch (RuntimeException e) {
            System.err.println("Login Failed: " + e.getMessage());
            return ResponseEntity.status(401).body(e.getMessage());
        }
    }

    @PostMapping("/google")
    public ResponseEntity<?> googleLogin(@RequestBody GoogleLoginRequest request) {
        return ResponseEntity.ok(authService.googleLogin(request));
    }

    @PostMapping("/partner/register")
    public ResponseEntity<?> registerPartner(@RequestBody PartnerRegistrationRequest request) {
        // Spring will now be able to instantiate PartnerRegistrationRequest because it
        // is static
        return ResponseEntity.ok(authService.registerPartner(request));
    }

    @GetMapping("/me")
    public ResponseEntity<?> getCurrentUser(@RequestHeader("Authorization") String token) {
        // The service should validate the token and return user details
        return ResponseEntity.ok(authService.getCurrentUser(token));
    }

    @GetMapping("/admin/verify")
    public ResponseEntity<?> verifyAdmin(
            @RequestHeader(value = "Authorization", required = false) String token) {
        User admin = userService.requireAdmin(token);
        return ResponseEntity.ok(Map.of(
                "authorized", true,
                "email", admin.getEmail(),
                "role", admin.getRole().name(),
                "name", admin.getName() != null ? admin.getName() : "EatHub Admin"
        ));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(@RequestBody ForgotPasswordRequest request) {
        authService.forgotPassword(request);
        return ResponseEntity.ok(Map.of("message", "OTP sent to your email"));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(@RequestBody ResetPasswordRequest request) {
        authService.resetPassword(request);
        return ResponseEntity.ok(Map.of("message", "Password reset successful"));
    }
}
