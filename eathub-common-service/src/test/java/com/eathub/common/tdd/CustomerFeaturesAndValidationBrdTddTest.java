package com.eathub.common.tdd;

import com.eathub.common.dto.ReviewDTO.ReviewRequest;
import com.eathub.common.dto.ReviewDTO.ReviewResponse;
import com.eathub.common.dto.SupportDTO.SupportRequest;
import com.eathub.common.dto.UserProfileDTO;
import com.eathub.common.entity.*;
import com.eathub.common.repository.*;
import com.eathub.common.service.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.web.server.ResponseStatusException;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("BRD FR-07, FR-08, FR-11, FR-12 & NFR-04: Customer Features & Validation TDD")
class CustomerFeaturesAndValidationBrdTddTest {

    @Mock
    private FavoriteRepository favoriteRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private MenuItemRepository menuItemRepository;
    @Mock
    private RestaurantRepository restaurantRepository;
    @Mock
    private HomeFoodProviderRepository homeFoodProviderRepository;
    @Mock
    private ChefRepository chefRepository;
    @Mock
    private RestaurantService restaurantService;
    @Mock
    private HomeFoodService homeFoodService;
    @Mock
    private ChefManagementService chefService;
    @Mock
    private MenuService menuService;

    @InjectMocks
    private FavoriteService favoriteService;

    @Mock
    private UserProfileRepository userProfileRepository;
    @Mock
    private JwtService jwtService;
    @InjectMocks
    private UserService userService;

    @Mock
    private ReviewRepository reviewRepository;
    @Mock
    private ApplicationEventPublisher eventPublisher;
    @Mock
    private NotificationHistoryService notificationHistoryService;
    @InjectMocks
    private ReviewService reviewService;

    @Mock
    private SupportTicketRepository supportTicketRepository;
    @Mock
    private JavaMailSender mailSender;
    @InjectMocks
    private SupportService supportService;

    @Test
    @DisplayName("BRD-FR-07.1 [MAJOR TDD]: FavoriteService normalizes targetType casing before lookup and save")
    void tc_fr07_1_favoriteService_normalizesTargetTypeCasing() {
        User u = User.builder().id("u-1").email("c@test.com").build();
        when(userRepository.findById("u-1")).thenReturn(Optional.of(u));
        when(favoriteRepository.save(any(Favorite.class))).thenAnswer(inv -> inv.getArgument(0));

        favoriteService.toggleFavorite("u-1", "rest-1", "restaurant");

        verify(favoriteRepository).existsByUserIdAndTargetIdAndTargetType("u-1", "rest-1", "RESTAURANT");
    }

    @Test
    @DisplayName("BRD-FR-07.2 [MAJOR TDD]: Partial UserProfile update preserves existing fields when null")
    void tc_fr07_2_userService_partialProfileUpdatePreservesUnsetFields() {
        User user = User.builder().id("u-1").email("c@test.com").name("Customer").phone("+919876543210").build();
        UserProfile existingProfile = UserProfile.builder()
                .id("p-1")
                .user(user)
                .firstName("Bharath")
                .lastName("Reddy")
                .city("Hyderabad")
                .country("India")
                .build();

        when(jwtService.extractUsername("good.jwt")).thenReturn("c@test.com");
        when(userRepository.findByEmail("c@test.com")).thenReturn(Optional.of(user));
        when(userProfileRepository.findByUser_Id("u-1")).thenReturn(Optional.of(existingProfile));

        UserProfileDTO partial = new UserProfileDTO();
        partial.setName("Updated Name"); // firstName, lastName, city intentionally null

        UserProfileDTO result = userService.updateUserProfile("Bearer good.jwt", partial);
        assertAll(
                () -> assertEquals("Updated Name", result.getName()),
                () -> assertEquals("Bharath", result.getFirstName(),
                        "BRD-FR-07.2 violation: Partial update wiped firstName to null"),
                () -> assertEquals("Hyderabad", result.getCity(),
                        "BRD-FR-07.2 violation: Partial update wiped city to null"));
    }

    @Test
    @DisplayName("BRD-FR-08.1 [PASS]: Review rating outside 1..5 is rejected with 400")
    void tc_fr08_1_reviewService_rejectsOutOfBoundsRating() {
        ReviewRequest bad = ReviewRequest.builder()
                .customerId("u-1").targetId("rest-1").targetType("Restaurant").rating(6.0).build();
        assertThrows(ResponseStatusException.class, () -> reviewService.submitReview(bad));
    }

    @Test
    @DisplayName("BRD-FR-08.1 [CRITICAL TDD]: Provider owner cannot submit review on their own business")
    void tc_fr08_1_reviewService_blocksSelfReviewByProviderOwner() {
        User owner = User.builder().id("owner-1").name("Owner").build();
        Restaurant rest = Restaurant.builder().id("rest-1").name("Rest").owner(owner).build();

        when(userRepository.findById("owner-1")).thenReturn(Optional.of(owner));
        when(restaurantRepository.findById("rest-1")).thenReturn(Optional.of(rest));
        when(reviewRepository.save(any(Review.class))).thenAnswer(inv -> {
            Review rv = inv.getArgument(0);
            rv.setId("rev-1");
            return rv;
        });

        ReviewRequest selfReview = ReviewRequest.builder()
                .customerId("owner-1")
                .targetId("rest-1")
                .targetType("Restaurant")
                .rating(5.0)
                .comment("5 stars to myself!")
                .build();

        assertThrows(ResponseStatusException.class, () -> reviewService.submitReview(selfReview),
                "BRD-FR-08.1 violation: Provider owner allowed to review their own restaurant");
    }

    @Test
    @DisplayName("BRD-FR-11.1 [MAJOR TDD]: Notification JSON must serialize field as 'isRead' matching frontend TypeScript interface")
    void tc_fr11_1_notificationEntity_serializesIsReadKey() throws Exception {
        Notification n = Notification.builder().id("n-1").userId("u-1").title("Hi").isRead(false).build();
        String json = new ObjectMapper().writeValueAsString(n);
        assertTrue(json.contains("\"isRead\":false"),
                "BRD-FR-11.1 violation: Jackson serialized Notification.isRead as " + json + " instead of \"isRead\"");
    }

    @Test
    @DisplayName("BRD-FR-12.1 [MAJOR TDD]: SupportService rejects malformed senderEmail formats")
    void tc_fr12_1_supportService_rejectsMalformedEmailAddress() {
        SupportRequest badEmail = SupportRequest.builder()
                .senderEmail("not-a-valid-email")
                .subject("Help")
                .description("Broken payout")
                .build();

        when(supportTicketRepository.save(any(SupportTicket.class))).thenAnswer(inv -> {
            SupportTicket st = inv.getArgument(0);
            st.setId("sup-1");
            return st;
        });
        assertThrows(ResponseStatusException.class, () -> supportService.submitIssue(badEmail),
                "BRD-FR-12.1 violation: SupportService accepted malformed senderEmail without validation");
    }

    @Test
    @DisplayName("BRD-NFR-04 [MAJOR TDD]: Controllers must enforce Jakarta @Valid on request DTOs")
    void tc_nfr04_controllersMustUseValidAnnotation() throws Exception {
        try (Stream<Path> paths = Files.list(Path.of("src/main/java/com/eathub/common/controller"))) {
            boolean anyValidUsed = paths
                    .filter(p -> p.toString().endsWith(".java"))
                    .anyMatch(p -> {
                        try {
                            return Files.readString(p).contains("@Valid");
                        } catch (Exception e) {
                            return false;
                        }
                    });
            assertTrue(anyValidUsed,
                    "BRD-NFR-04 violation: Zero controllers use @Valid Jakarta Bean Validation");
        }
    }
}
