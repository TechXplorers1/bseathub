package com.eathub.common.tdd;

import com.eathub.common.dto.ChefBookingDTO;
import com.eathub.common.dto.MenuItemDTO;
import com.eathub.common.dto.MenuItemRequestDTO;
import com.eathub.common.dto.OfferCancelRequestDTO;
import com.eathub.common.entity.*;
import com.eathub.common.repository.*;
import com.eathub.common.service.ChefBookingService;
import com.eathub.common.service.ImageStorageService;
import com.eathub.common.service.MenuService;
import com.eathub.common.service.NotificationHistoryService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("BRD FR-06 & FR-09.2: Chef Bookings & Menu Operations TDD")
class ChefBookingsAndMenuBrdTddTest {

    @Mock private ChefBookingRepository chefBookingRepository;
    @Mock private ChefRepository chefRepository;
    @Mock private UserRepository userRepository;
    @Mock private ChefServiceRepository chefServiceRepository;
    @Mock private ApplicationEventPublisher eventPublisher;
    @Mock private NotificationHistoryService notificationHistoryService;

    @InjectMocks
    private ChefBookingService chefBookingService;

    @Mock private MenuItemRepository menuItemRepository;
    @Mock private MenuCategoryRepository menuCategoryRepository;
    @Mock private RestaurantRepository restaurantRepository;
    @Mock private HomeFoodProviderRepository homeFoodProviderRepository;
    @Mock private ImageStorageService imageStorageService;
    @Mock private OrderRepository orderRepository;
    @Mock private FavoriteRepository favoriteRepository;

    @InjectMocks
    private MenuService menuService;

    @Test
    @DisplayName("BRD-FR-06.1 [PASS]: Blocks chef from booking themselves")
    void tc_fr06_1_createBooking_blocksChefSelfBooking() {
        User chefUser = User.builder().id("u-chef").name("Chef").role(UserRole.CHEF).password("x").build();
        Chef chef = Chef.builder().id("chef-1").name("Chef 1").owner(chefUser).isActive(true).build();

        when(userRepository.findById("u-chef")).thenReturn(Optional.of(chefUser));
        when(chefRepository.findById("chef-1")).thenReturn(Optional.of(chef));

        ChefBookingDTO dto = ChefBookingDTO.builder()
                .customerId("u-chef")
                .chefId("chef-1")
                .eventDate(LocalDateTime.now().plusDays(2))
                .guests(10)
                .totalAmount(500.0)
                .build();

        assertThrows(RuntimeException.class, () -> chefBookingService.createBooking(dto));
    }

    @Test
    @DisplayName("BRD-FR-06.1 [CRITICAL TDD]: Rejects past event dates and non-positive guest counts")
    void tc_fr06_1_createBooking_rejectsPastEventDateAndNonPositiveGuests() {
        User cust = User.builder().id("cust-1").name("Cust").role(UserRole.USER).password("x").build();
        User chefUser = User.builder().id("u-chef").name("Chef").role(UserRole.CHEF).password("x").build();
        Chef chef = Chef.builder().id("chef-1").name("Chef 1").owner(chefUser).isActive(true).build();

        when(userRepository.findById("cust-1")).thenReturn(Optional.of(cust));
        when(chefRepository.findById("chef-1")).thenReturn(Optional.of(chef));
        when(chefBookingRepository.save(any(ChefBooking.class))).thenAnswer(inv -> {
            ChefBooking b = inv.getArgument(0);
            b.setId("bk-invalid");
            return b;
        });

        ChefBookingDTO invalid = ChefBookingDTO.builder()
                .customerId("cust-1")
                .chefId("chef-1")
                .eventDate(LocalDateTime.now().minusDays(3))
                .guests(0)
                .totalAmount(-50.0)
                .build();

        assertThrows(RuntimeException.class, () -> chefBookingService.createBooking(invalid),
                "BRD-FR-06.1 violation: Past eventDate, 0 guests, and negative totalAmount must be rejected");
    }

    @Test
    @DisplayName("BRD-FR-06.2 [PASS]: Computes earnings across completed paid bookings")
    void tc_fr06_2_getChefEarnings_sumsCompletedPaidBookings() {
        ChefBooking paidCompleted = ChefBooking.builder().status("Completed").paymentStatus("Paid").totalAmount(1200.0).build();
        ChefBooking unpaidCompleted = ChefBooking.builder().status("Completed").paymentStatus("Unpaid").totalAmount(500.0).build();
        when(chefBookingRepository.findTop50ByChef_Id("chef-1")).thenReturn(List.of(paidCompleted, unpaidCompleted));

        assertEquals(1200.0, chefBookingService.getChefEarnings("chef-1"));
    }

    @Test
    @DisplayName("BRD-FR-06.2 [CRITICAL TDD]: getChefEarnings must handle null status/paymentStatus without NPE")
    void tc_fr06_2_getChefEarnings_handlesNullStatusSafely() {
        ChefBooking nullFields = ChefBooking.builder().status(null).paymentStatus(null).totalAmount(null).build();
        when(chefBookingRepository.findTop50ByChef_Id("chef-1")).thenReturn(List.of(nullFields));

        assertDoesNotThrow(() -> chefBookingService.getChefEarnings("chef-1"),
                "BRD-FR-06.2 violation: getChefEarnings throws NullPointerException when status/paymentStatus is null");
    }

    @Test
    @DisplayName("BRD-FR-09.2 [CRITICAL TDD]: Menu import payload deserializes restaurant relationship cleanly without NPE")
    void tc_fr09_2_menuServiceImport_deserializesRestaurantWithoutNpe() throws Exception {
        String json = "[{\"title\":\"Starters\",\"restaurant\":{\"id\":\"rest-1\"}}]";
        MenuCategory[] parsed = new ObjectMapper().readValue(json, MenuCategory[].class);

        assertNotNull(parsed[0].getRestaurant(),
                "BRD-FR-09.2 violation: @JsonIgnore on MenuCategory.restaurant drops restaurant ID on /v1/menu/import and causes NPE");
    }

    @Test
    @DisplayName("BRD-FR-09.2 [CRITICAL TDD]: MenuService.update preserves existing name & price on partial payload")
    void tc_fr09_2_menuServiceUpdate_preservesExistingNameAndPriceOnPartialUpdate() {
        Restaurant rest = Restaurant.builder().id("rest-1").name("Rest").build();
        MenuCategory cat = MenuCategory.builder().id("cat-1").title("Mains").restaurant(rest).build();
        MenuItem existing = MenuItem.builder().id("mi-1").name("Biryani").price(15.0).status("Available").isSpecial(false).category(cat).restaurant(rest).build();

        when(menuItemRepository.findById("mi-1")).thenReturn(Optional.of(existing));
        when(menuItemRepository.save(any(MenuItem.class))).thenAnswer(inv -> inv.getArgument(0));

        MenuItemRequestDTO partial = new MenuItemRequestDTO();
        partial.setStatus("Out of Stock"); // partial update leaving name & price null

        MenuItemDTO updated = menuService.update("mi-1", partial);
        assertEquals("Biryani", updated.getName(), "BRD-FR-09.2 violation: Partial MenuItem update wiped name to null");
        assertEquals(15.0, updated.getPrice(), "BRD-FR-09.2 violation: Partial MenuItem update wiped price to null");
    }

    @Test
    @DisplayName("Offer cancellation deactivates offer and broadcasts announcement notification to customers")
    void cancelOffer_deactivatesOfferAndNotifiesCustomers() {
        User owner = User.builder().id("owner-1").name("Owner").role(UserRole.RESTAURANT).password("x").build();
        User customer = User.builder().id("cust-1").name("Customer").role(UserRole.USER).fcmToken("fcm-1").password("x").build();
        Restaurant rest = Restaurant.builder().id("rest-1").name("Golden Spoon").slug("golden-spoon").owner(owner).build();
        MenuCategory cat = MenuCategory.builder().id("cat-1").title("Mains").restaurant(rest).build();
        Offer offer = Offer.builder().id("off-1").isActive(true).type("Percentage Discount").value(20.0).build();
        MenuItem item = MenuItem.builder()
                .id("mi-offer-1")
                .name("Paneer Tikka")
                .price(12.0)
                .category(cat)
                .restaurant(rest)
                .offer(offer)
                .build();
        offer.setMenuItem(item);

        when(menuItemRepository.findById("mi-offer-1")).thenReturn(Optional.of(item));
        when(menuItemRepository.save(any(MenuItem.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userRepository.findByRole(UserRole.USER)).thenReturn(List.of(customer, owner));
        when(notificationHistoryService.saveNotificationsBatch(anyList(), anyString(), anyString(), eq("OFFER"), eq("restaurant/golden-spoon")))
                .thenReturn(List.of(Notification.builder().id("notif-1").userId("cust-1").build()));

        OfferCancelRequestDTO req = OfferCancelRequestDTO.builder()
                .reason("Stock exhausted")
                .announcementTitle("Offer Ended: Paneer Tikka")
                .announcementMessage("Our 20% offer on Paneer Tikka has ended due to high demand.")
                .notifyUsers(true)
                .audience("ALL_CUSTOMERS")
                .build();

        var result = menuService.cancelOffer("mi-offer-1", req);

        assertFalse(Boolean.TRUE.equals(offer.getIsActive()));
        assertEquals(1, result.get("notifiedCount"));
        verify(notificationHistoryService).saveNotificationsBatch(
                eq(List.of("cust-1")),
                eq("Offer Ended: Paneer Tikka"),
                eq("Our 20% offer on Paneer Tikka has ended due to high demand."),
                eq("OFFER"),
                eq("restaurant/golden-spoon"));
        verify(eventPublisher).publishEvent(any(com.eathub.common.event.NotificationPushEvent.class));
    }

    @Test
    @DisplayName("Offer cancellation respects notifyUsers=false without sending notifications")
    void cancelOffer_skipsNotificationsWhenNotifyUsersFalse() {
        Restaurant rest = Restaurant.builder().id("rest-1").name("Golden Spoon").slug("golden-spoon").build();
        Offer offer = Offer.builder().id("off-2").isActive(true).type("Flash Deals").build();
        MenuItem item = MenuItem.builder().id("mi-offer-2").name("Burger").price(10.0).restaurant(rest).offer(offer).build();
        offer.setMenuItem(item);

        when(menuItemRepository.findById("mi-offer-2")).thenReturn(Optional.of(item));
        when(menuItemRepository.save(any(MenuItem.class))).thenAnswer(inv -> inv.getArgument(0));

        OfferCancelRequestDTO req = OfferCancelRequestDTO.builder()
                .reason("Ended early")
                .notifyUsers(false)
                .build();

        var result = menuService.cancelOffer("mi-offer-2", req);

        assertFalse(Boolean.TRUE.equals(offer.getIsActive()));
        assertEquals(0, result.get("notifiedCount"));
        verifyNoInteractions(notificationHistoryService);
    }
}
