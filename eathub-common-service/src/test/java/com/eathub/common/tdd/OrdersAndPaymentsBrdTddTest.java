package com.eathub.common.tdd;

import com.eathub.common.controller.PaymentController;
import com.eathub.common.dto.OrderDTO.OrderItemRequest;
import com.eathub.common.dto.OrderDTO.OrderRequest;
import com.eathub.common.dto.OrderDTO.OrderResponse;
import com.eathub.common.entity.*;
import com.eathub.common.repository.*;
import com.eathub.common.service.NotificationHistoryService;
import com.eathub.common.service.OrderService;
import com.eathub.common.service.UserService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.web.server.ResponseStatusException;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("BRD FR-04 & FR-05: Orders, Offers & Razorpay Payments TDD")
class OrdersAndPaymentsBrdTddTest {

    @Mock private OrderRepository orderRepository;
    @Mock private UserRepository userRepository;
    @Mock private RestaurantRepository restaurantRepository;
    @Mock private HomeFoodProviderRepository homeFoodRepository;
    @Mock private MenuItemRepository menuItemRepository;
    @Mock private ApplicationEventPublisher eventPublisher;
    @Mock private UserService userService;
    @Mock private OrderStatusHistoryRepository historyRepository;
    @Mock private NotificationHistoryService notificationHistoryService;

    @InjectMocks
    private OrderService orderService;

    private User customer() {
        return User.builder().id("cust-1").name("Customer One").email("c@test.com").role(UserRole.USER).password("x").build();
    }

    private Restaurant openRestaurant() {
        User owner = User.builder().id("owner-1").name("Owner").email("o@test.com").role(UserRole.RESTAURANT).password("x").build();
        return Restaurant.builder().id("rest-1").name("Restaurant1").owner(owner).isOpen(true).build();
    }

    @Test
    @DisplayName("BRD-FR-04.1 [PASS]: Server computes authoritative subtotal, 5% tax, $25 delivery fee, 4% platform fee")
    void tc_fr04_1_createOrder_computesAuthoritativeTotalForValidMenuItem() {
        User cust = customer();
        Restaurant rest = openRestaurant();
        MenuItem item = MenuItem.builder().id("item-1").name("Biryani").price(100.0).status("Available").restaurant(rest).build();

        when(userRepository.findById("cust-1")).thenReturn(Optional.of(cust));
        when(restaurantRepository.findById("rest-1")).thenReturn(Optional.of(rest));
        when(menuItemRepository.findAllById(anyList())).thenReturn(List.of(item));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            o.setId("ord-1");
            return o;
        });
        when(orderRepository.findWithDetailsById("ord-1")).thenAnswer(inv -> Optional.empty());

        OrderRequest req = OrderRequest.builder()
                .customerId("cust-1")
                .sourceType("Restaurant")
                .sourceId("rest-1")
                .deliveryAddress("123 Main St")
                .items(List.of(OrderItemRequest.builder().itemRefId("item-1").quantity(2).unitPrice(1.0).build()))
                .build();

        OrderResponse res = orderService.createOrder(req);
        assertEquals(200.0, res.getSubtotalAmount());
        assertEquals(10.0, res.getTaxAmount());
        assertEquals(25.0, res.getDeliveryFee());
        assertEquals(8.0, res.getPlatformFee());
        assertEquals(243.0, res.getTotalAmount());
    }

    @Test
    @DisplayName("BRD-FR-04.1 [PASS]: Providers cannot order from their own restaurant")
    void tc_fr04_1_createOrder_rejectsSelfOrderByOwner() {
        User owner = User.builder().id("owner-1").name("Owner").role(UserRole.RESTAURANT).password("x").build();
        Restaurant rest = Restaurant.builder().id("rest-1").name("Rest").owner(owner).isOpen(true).build();

        when(userRepository.findById("owner-1")).thenReturn(Optional.of(owner));
        when(restaurantRepository.findById("rest-1")).thenReturn(Optional.of(rest));

        OrderRequest req = OrderRequest.builder()
                .customerId("owner-1")
                .sourceType("Restaurant")
                .sourceId("rest-1")
                .items(List.of(OrderItemRequest.builder().itemRefId("item-1").quantity(1).unitPrice(10.0).build()))
                .build();

        assertThrows(ResponseStatusException.class, () -> orderService.createOrder(req));
    }

    @Test
    @DisplayName("BRD-FR-04.1 [CRITICAL TDD]: Order creation must reject unknown/missing itemRefId instead of trusting client unitPrice")
    void tc_fr04_1_createOrder_rejectsClientSuppliedUnitPriceWhenItemRefIdMissingOrUnknown() {
        User cust = customer();
        Restaurant rest = openRestaurant();

        when(userRepository.findById("cust-1")).thenReturn(Optional.of(cust));
        when(restaurantRepository.findById("rest-1")).thenReturn(Optional.of(rest));
        when(menuItemRepository.findAllById(anyList())).thenReturn(List.of());
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            o.setId("ord-forged");
            return o;
        });

        OrderRequest req = OrderRequest.builder()
                .customerId("cust-1")
                .sourceType("Restaurant")
                .sourceId("rest-1")
                .deliveryAddress("123 Main St")
                .items(List.of(OrderItemRequest.builder().itemRefId("forged-id").itemName("Hack Dish").quantity(1).unitPrice(0.01).build()))
                .build();

        assertThrows(ResponseStatusException.class, () -> orderService.createOrder(req),
                "BRD-FR-04.1 violation: Client-supplied unitPrice must not be accepted for unknown menu items");
    }

    @Test
    @DisplayName("BRD-FR-04.1 [CRITICAL TDD]: Out of Stock menu items must be rejected at order creation")
    void tc_fr04_1_createOrder_rejectsOutOfStockMenuItem() {
        User cust = customer();
        Restaurant rest = openRestaurant();
        MenuItem outOfStock = MenuItem.builder().id("item-oos").name("SoldOut").price(50.0).status("Out of Stock").restaurant(rest).build();

        when(userRepository.findById("cust-1")).thenReturn(Optional.of(cust));
        when(restaurantRepository.findById("rest-1")).thenReturn(Optional.of(rest));
        when(menuItemRepository.findAllById(anyList())).thenReturn(List.of(outOfStock));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            o.setId("ord-oos");
            return o;
        });

        OrderRequest req = OrderRequest.builder()
                .customerId("cust-1")
                .sourceType("Restaurant")
                .sourceId("rest-1")
                .deliveryAddress("123 Main St")
                .items(List.of(OrderItemRequest.builder().itemRefId("item-oos").quantity(1).build()))
                .build();

        assertThrows(ResponseStatusException.class, () -> orderService.createOrder(req),
                "BRD-FR-04.1 violation: Out of Stock item cannot be ordered");
    }

    @Test
    @DisplayName("BRD-FR-04.2 [CRITICAL TDD]: Expired offers must not discount item unit prices")
    void tc_fr04_2_createOrder_ignoresExpiredOffer() {
        User cust = customer();
        Restaurant rest = openRestaurant();
        MenuItem item = MenuItem.builder().id("item-exp").name("Pasta").price(100.0).status("Available").restaurant(rest).build();
        Offer expiredOffer = Offer.builder()
                .menuItem(item)
                .isActive(true)
                .type("percentage")
                .value(50.0)
                .startDate(LocalDate.now().minusDays(10))
                .endDate(LocalDate.now().minusDays(1))
                .build();
        item.setOffer(expiredOffer);

        when(userRepository.findById("cust-1")).thenReturn(Optional.of(cust));
        when(restaurantRepository.findById("rest-1")).thenReturn(Optional.of(rest));
        when(menuItemRepository.findAllById(anyList())).thenReturn(List.of(item));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            o.setId("ord-exp");
            return o;
        });
        when(orderRepository.findWithDetailsById("ord-exp")).thenReturn(Optional.empty());

        OrderRequest req = OrderRequest.builder()
                .customerId("cust-1")
                .sourceType("Restaurant")
                .sourceId("rest-1")
                .deliveryAddress("123 Main St")
                .items(List.of(OrderItemRequest.builder().itemRefId("item-exp").quantity(1).build()))
                .build();

        OrderResponse res = orderService.createOrder(req);
        assertEquals(100.0, res.getSubtotalAmount(),
                "BRD-FR-04.2 violation: Expired offer (endDate in past) was applied to order subtotal");
    }

    @Test
    @DisplayName("BRD-FR-04.3 [CRITICAL TDD]: PaymentController must verify signatures and return 400 (not NPE) on invalid input")
    void tc_fr04_3_paymentController_verifiesSignatureAndRejectsNullOrZeroAmount() throws Exception {
        PaymentController controller = new PaymentController();
        Exception thrown = assertThrows(Exception.class, () -> controller.createOrder(Map.of("currency", "INR")));
        assertFalse(thrown instanceof NullPointerException,
                "BRD-NFR-04 violation: PaymentController.createOrder threw NullPointerException instead of 400 BAD_REQUEST");

        String controllerSrc = Files.readString(Path.of("src/main/java/com/eathub/common/controller/PaymentController.java"));
        assertTrue(controllerSrc.contains("verify"),
                "BRD-FR-04.3 violation: PaymentController lacks Razorpay HMAC signature verification endpoint");
    }

    @Test
    @DisplayName("BRD-FR-05.1 [MAJOR TDD]: Order status state machine must reject backward transition Out for Delivery -> Pending Approval")
    void tc_fr05_1_updateOrderStatus_rejectsBackwardTransition() {
        Order order = Order.builder()
                .id("ord-10")
                .customer(customer())
                .restaurant(openRestaurant())
                .sourceType("Restaurant")
                .currentStatusId("Out for Delivery")
                .build();
        when(orderRepository.findById("ord-10")).thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        assertThrows(ResponseStatusException.class,
                () -> orderService.updateOrderStatus("ord-10", "Pending Approval"),
                "BRD-FR-05.1 violation: Backward status transition Out for Delivery -> Pending Approval must be rejected");
    }

    @Test
    @DisplayName("BRD-FR-05.1 [CRITICAL TDD]: Payment update must not regress Delivered order back to Confirmed")
    void tc_fr05_1_updatePaymentStatus_doesNotRegressDeliveredOrderBackToConfirmed() {
        Order delivered = Order.builder()
                .id("ord-11")
                .customer(customer())
                .restaurant(openRestaurant())
                .sourceType("Restaurant")
                .currentStatusId("Delivered")
                .paymentStatus("Unpaid")
                .totalAmount(100.0)
                .build();
        when(orderRepository.findById("ord-11")).thenReturn(Optional.of(delivered));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        OrderResponse res = orderService.updatePaymentStatus("ord-11", "Paid");
        assertEquals("Delivered", res.getCurrentStatusId(),
                "BRD-FR-05.1 violation: updatePaymentStatus('Paid') regressed Delivered order back to " + res.getCurrentStatusId());
    }

    @Test
    @DisplayName("BRD-FR-05.2 [MAJOR TDD]: Cancelling order with default/null cancelledBy must notify Provider, not Customer")
    void tc_fr05_2_cancelOrder_withNullCancelledByNotifiesProviderNotCustomer() {
        User cust = User.builder().id("cust-1").name("Cust").fcmToken("cust-fcm").build();
        User owner = User.builder().id("owner-1").name("Owner").fcmToken("owner-fcm").build();
        Restaurant rest = Restaurant.builder().id("rest-1").name("Rest").owner(owner).build();

        Order order = Order.builder()
                .id("ord-12")
                .customer(cust)
                .restaurant(rest)
                .sourceType("Restaurant")
                .currentStatusId("Confirmed")
                .build();

        when(orderRepository.findById("ord-12")).thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        orderService.cancelOrder("ord-12", "Changed mind", null);

        verify(notificationHistoryService).saveNotification(eq("owner-1"), anyString(), contains("Customer cancelled"), eq("ORDER"), eq("ord-12"));
        verify(notificationHistoryService, never()).saveNotification(eq("cust-1"), anyString(), contains("provider has cancelled"), anyString(), anyString());
    }
}
