package com.eathub.common.tdd;

import com.eathub.common.dto.AuthDTOs.GoogleLoginRequest;
import com.eathub.common.dto.AuthDTOs.LoginRequest;
import com.eathub.common.dto.AuthDTOs.AuthResponse;
import com.eathub.common.entity.Otp;
import com.eathub.common.entity.User;
import com.eathub.common.entity.UserRole;
import com.eathub.common.repository.*;
import com.eathub.common.service.AuthService;
import com.eathub.common.service.JwtService;
import com.eathub.common.service.OtpService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("BRD FR-01 & NFR-01/02: Authentication, OTP & Security TDD")
class AuthAndSecurityBrdTddTest {

    @Mock private UserRepository userRepository;
    @Mock private UserProfileRepository userProfileRepository;
    @Mock private RestaurantRepository restaurantRepository;
    @Mock private ChefRepository chefRepository;
    @Mock private HomeFoodProviderRepository homeFoodRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private JwtService jwtService;
    @Mock private OtpService otpService;

    @InjectMocks
    private AuthService authService;

    @Mock private OtpRepository otpRepository;
    @Mock private JavaMailSender mailSender;

    @InjectMocks
    private OtpService realOtpService;

    private final BCryptPasswordEncoder realEncoder = new BCryptPasswordEncoder();

    @Test
    @DisplayName("BRD-FR-01.1 [PASS]: Login issues JWT when valid email & password are provided")
    void tc_fr01_1_login_succeedsWithValidPassword() {
        User user = User.builder()
                .id("u-1")
                .email("bharath@techxplorers.in")
                .name("user one")
                .role(UserRole.USER)
                .password(realEncoder.encode("12345@Tx"))
                .build();

        when(userRepository.findByEmail("bharath@techxplorers.in")).thenReturn(Optional.of(user));
        when(jwtService.generateToken(user)).thenReturn("valid.jwt.token");

        AuthResponse res = authService.login(new LoginRequest("bharath@techxplorers.in", "12345@Tx"));

        assertNotNull(res);
        assertEquals("valid.jwt.token", res.getToken());
        assertEquals("USER", res.getRole());
    }

    @Test
    @DisplayName("BRD-FR-01.1 [CRITICAL TDD]: Login must reject invalid password")
    void tc_fr01_1_login_rejectsWrongPassword() {
        User user = User.builder()
                .id("u-1")
                .email("bharath@techxplorers.in")
                .name("user one")
                .role(UserRole.USER)
                .password(realEncoder.encode("12345@Tx"))
                .build();

        when(userRepository.findByEmail("bharath@techxplorers.in")).thenReturn(Optional.of(user));

        assertThrows(RuntimeException.class,
                () -> authService.login(new LoginRequest("bharath@techxplorers.in", "WRONG_PASSWORD_999")),
                "BRD-FR-01.1 violation: AuthService.login() must validate password before issuing JWT");
    }

    @Test
    @DisplayName("BRD-FR-01.4 [PASS]: Expired OTP is rejected")
    void tc_fr01_4_verifyOtp_rejectsExpiredOtp() {
        Otp expired = Otp.builder()
                .id("otp-1")
                .email("bharath@techxplorers.in")
                .otpCode("123456")
                .expiryTime(LocalDateTime.now().minusMinutes(1))
                .build();

        when(otpRepository.findTopByEmailOrderByExpiryTimeDesc("bharath@techxplorers.in"))
                .thenReturn(Optional.of(expired));

        assertFalse(realOtpService.verifyOtp("bharath@techxplorers.in", "123456"));
    }

    @Test
    @DisplayName("BRD-FR-01.4 [CRITICAL TDD]: Verified OTP must be single-use and rejected on replay")
    void tc_fr01_4_verifyOtp_cannotReplaySameOtpTwice() {
        Otp activeOtp = Otp.builder()
                .id("otp-2")
                .email("bharath@techxplorers.in")
                .otpCode("654321")
                .expiryTime(LocalDateTime.now().plusMinutes(4))
                .build();

        when(otpRepository.findTopByEmailOrderByExpiryTimeDesc("bharath@techxplorers.in"))
                .thenReturn(Optional.of(activeOtp));

        assertTrue(realOtpService.verifyOtp("bharath@techxplorers.in", "654321"));
        verify(otpRepository, atLeastOnce()).delete(any(Otp.class));
    }

    @Test
    @DisplayName("BRD-NFR-01 [CRITICAL TDD]: JwtService must not hardcode public jwt.io example secret")
    void tc_nfr01_jwtSecretMustNotUsePublicExampleKey() throws Exception {
        String source = Files.readString(Path.of("src/main/java/com/eathub/common/service/JwtService.java"));
        assertFalse(source.contains("KMUFsIDTnFmyG3nMiGM6H9FNFUROf3wh7SmqJp-QV30"),
                "BRD-NFR-01 violation: JwtService uses hardcoded public jwt.io example SECRET_KEY");
    }

    @Test
    @DisplayName("BRD-NFR-01 [CRITICAL TDD]: SecurityConfig must protect private user, order, booking, and support endpoints")
    void tc_nfr01_securityConfigMustNotPermitAllSensitiveEndpoints() throws Exception {
        String source = Files.readString(Path.of("src/main/java/com/eathub/common/config/SecurityConfig.java"));
        boolean hasPermitAllOnPrivateRoutes = source.contains("\"/v1/orders/**\"")
                && source.contains("\"/v1/users/**\"")
                && source.contains(".permitAll()");
        assertFalse(hasPermitAllOnPrivateRoutes,
                "BRD-NFR-01 violation: SecurityConfig permits unauthenticated requests to /v1/orders/**, /v1/users/**, /v1/chef-bookings/**, /v1/support/**");
    }

    @Test
    @DisplayName("Admin login succeeds for admin@gmail.com with matching password and rejects wrong password")
    void adminLogin_validatesPasswordStrictly() {
        User admin = User.builder()
                .id("admin-1")
                .email("admin@gmail.com")
                .name("EatHub Admin")
                .role(UserRole.ADMIN)
                .password(realEncoder.encode("12345@Tx"))
                .build();

        when(userRepository.findByEmail("admin@gmail.com")).thenReturn(Optional.of(admin));
        when(passwordEncoder.matches("12345@Tx", admin.getPassword())).thenReturn(true);
        when(passwordEncoder.matches("wrongpass", admin.getPassword())).thenReturn(false);
        when(jwtService.generateToken(admin)).thenReturn("admin.jwt.token");

        AuthResponse res = authService.login(new LoginRequest("admin@gmail.com", "12345@Tx"));
        assertEquals("ADMIN", res.getRole());
        assertEquals("admin.jwt.token", res.getToken());

        assertThrows(RuntimeException.class,
                () -> authService.login(new LoginRequest("admin@gmail.com", "wrongpass")));
    }

    @Test
    @DisplayName("Google login rejects admin@gmail.com")
    void googleLogin_blocksAdminAccount() {
        assertThrows(RuntimeException.class,
                () -> authService.googleLogin(new GoogleLoginRequest("admin@gmail.com", "Admin", "")));
    }

    @Test
    @DisplayName("BRD-NFR-02 [CRITICAL TDD]: application.yml must externalize SMTP and Razorpay secrets via env vars")
    void tc_nfr02_applicationYmlMustNotContainHardcodedCredentials() throws Exception {
        String yml = Files.readString(Path.of("src/main/resources/application.yml"));
        assertAll(
                () -> assertFalse(yml.contains("07072023@TxYb"),
                        "BRD-NFR-02 violation: Plaintext SMTP password hardcoded in application.yml"),
                () -> assertFalse(yml.contains("doKfQtwdKfdoeSYV2oIukWU3"),
                        "BRD-NFR-02 violation: Plaintext Razorpay key-secret hardcoded in application.yml")
        );
    }
}
