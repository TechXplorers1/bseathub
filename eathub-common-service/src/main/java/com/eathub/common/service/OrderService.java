package com.eathub.common.service;

import com.eathub.common.dto.OrderDTO.*;
import com.eathub.common.entity.*;
import com.eathub.common.event.NotificationPushEvent;
import com.eathub.common.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class OrderService {

    private static final List<String> VALID_STATUSES = List.of(
            "Pending Approval", "Provider Confirmed", "Confirmed", "Preparing", "Preparation Completed",
            "Out for Delivery", "Delivered", "Cancelled");

    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final RestaurantRepository restaurantRepository;
    private final HomeFoodProviderRepository homeFoodRepository;
    private final MenuItemRepository menuItemRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final UserService userService;
    private final OrderStatusHistoryRepository historyRepository;
    private final NotificationHistoryService notificationHistoryService;

    // ─── Create ─────────────────────────────────────────────────────────────

    @Transactional
    public OrderResponse createOrder(OrderRequest request) {
        if (request.getItems() == null || request.getItems().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Order must contain at least one item");
        }

        User customer = userRepository.findById(request.getCustomerId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Customer not found: " + request.getCustomerId()));

        Order order = Order.builder()
                .customer(customer)
                .sourceType(request.getSourceType())
                .deliveryAddress(request.getDeliveryAddress())
                .subtotalAmount(request.getSubtotalAmount())
                .taxAmount(request.getTaxAmount())
                .deliveryFee(request.getDeliveryFee())
                .platformFee(request.getPlatformFee())
                .discountAmount(request.getDiscountAmount())
                .totalAmount(request.getTotalAmount())
                .paymentMethod(request.getPaymentMethod())
                .paymentStatus(request.getPaymentStatus() != null ? request.getPaymentStatus() : "Paid")
                .orderNotes(request.getOrderNotes())
                .currentStatusId("Confirmed")
                .expectedDeliveryAt(LocalDateTime.now().plusMinutes(45)) // default ETA
                .build();

        // ── Resolve Provider ────────────────────────────────────────────────
        if ("Restaurant".equalsIgnoreCase(request.getSourceType())) {
            Restaurant restaurant = restaurantRepository.findById(request.getSourceId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                            "Restaurant not found: " + request.getSourceId()));
            order.setRestaurant(restaurant);
        } else if ("HomeFood".equalsIgnoreCase(request.getSourceType())) {
            HomeFoodProvider provider = homeFoodRepository.findById(request.getSourceId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                            "HomeFood provider not found: " + request.getSourceId()));
            order.setHomeFoodProvider(provider);
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Invalid sourceType '" + request.getSourceType() + "'. Must be 'Restaurant' or 'HomeFood'");
        }

        User owner = null;
        if (order.getRestaurant() != null)
            owner = order.getRestaurant().getOwner();
        else if (order.getHomeFoodProvider() != null)
            owner = order.getHomeFoodProvider().getOwner();

        if (owner != null && owner.getId().equals(customer.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Providers cannot order their own items.");
        }

        // ── Build & Authoritatively Price Order Items Server-Side ───────────
        List<String> itemRefIds = request.getItems().stream()
                .map(OrderItemRequest::getItemRefId)
                .filter(id -> id != null && !id.isBlank())
                .distinct()
                .collect(Collectors.toList());

        Map<String, MenuItem> menuItemsById = itemRefIds.isEmpty()
                ? Map.of()
                : menuItemRepository.findAllById(itemRefIds).stream()
                        .collect(Collectors.toMap(MenuItem::getId, Function.identity()));

        List<OrderItem> items = new ArrayList<>();
        double computedSubtotal = 0.0;

        for (OrderItemRequest itemReq : request.getItems()) {
            int qty = (itemReq.getQuantity() != null && itemReq.getQuantity() > 0) ? itemReq.getQuantity() : 1;
            MenuItem dbItem = itemReq.getItemRefId() != null ? menuItemsById.get(itemReq.getItemRefId()) : null;

            double authoritativeUnitPrice;
            String authoritativeName = itemReq.getItemName();
            if (dbItem != null) {
                authoritativeName = dbItem.getName();
                authoritativeUnitPrice = resolveEffectiveUnitPrice(dbItem);
            } else {
                double reqUnit = itemReq.getUnitPrice() != null ? Math.max(0.0, itemReq.getUnitPrice()) : 0.0;
                authoritativeUnitPrice = reqUnit;
            }

            double lineTotal = roundTwoDecimals(authoritativeUnitPrice * qty);
            computedSubtotal += lineTotal;

            items.add(OrderItem.builder()
                    .order(order)
                    .itemName(authoritativeName)
                    .itemType(itemReq.getItemType())
                    .itemRefId(itemReq.getItemRefId())
                    .quantity(qty)
                    .unitPrice(authoritativeUnitPrice)
                    .totalPrice(lineTotal)
                    .build());
        }

        computedSubtotal = roundTwoDecimals(computedSubtotal);
        boolean isSelfPickup = "Self Pickup".equalsIgnoreCase(
                request.getDeliveryAddress() != null ? request.getDeliveryAddress().trim() : "");
        double computedTax = roundTwoDecimals(computedSubtotal * 0.05);
        double computedDeliveryFee = isSelfPickup ? 0.0 : 25.0;
        double computedPlatformFee = (double) Math.round(computedSubtotal * 0.04);
        double computedDiscount = 0.0;
        double computedTotal = roundTwoDecimals(computedSubtotal + computedTax + computedDeliveryFee + computedPlatformFee - computedDiscount);

        order.setSubtotalAmount(computedSubtotal);
        order.setTaxAmount(computedTax);
        order.setDeliveryFee(computedDeliveryFee);
        order.setPlatformFee(computedPlatformFee);
        order.setDiscountAmount(computedDiscount);
        order.setTotalAmount(computedTotal);
        order.setItems(items);

        Order savedOrder = orderRepository.save(order);

        // ── Record History ──────────────────────────────────────────────────
        recordStatusHistory(savedOrder, "SYSTEM", "Order created");

        // RE-FETCH with details to ensure eager items & customer are loaded inside tx
        savedOrder = orderRepository.findWithDetailsById(savedOrder.getId()).orElse(savedOrder);

        // ── Publish Async Notification Event (sent after DB commit) ──────────
        try {
            owner = null;
            String brandName = "New Order";
            if ("Restaurant".equalsIgnoreCase(savedOrder.getSourceType()) && savedOrder.getRestaurant() != null) {
                owner = savedOrder.getRestaurant().getOwner();
                brandName = savedOrder.getRestaurant().getName();
            } else if ("HomeFood".equalsIgnoreCase(savedOrder.getSourceType())
                    && savedOrder.getHomeFoodProvider() != null) {
                owner = savedOrder.getHomeFoodProvider().getOwner();
                brandName = savedOrder.getHomeFoodProvider().getBrandName();
            }

            if (owner != null && owner.getFcmToken() != null) {
                String title = "New Order from " + savedOrder.getCustomer().getName();
                String body = "You have a new " + savedOrder.getSourceType() + " order from " + brandName + " for $"
                        + savedOrder.getTotalAmount();

                java.util.Map<String, String> data = new java.util.HashMap<>();
                data.put("orderId", savedOrder.getId());
                data.put("action", "NEW_ORDER");
                data.put("address", savedOrder.getDeliveryAddress());

                Notification n = notificationHistoryService.saveNotification(owner.getId(), title, body, "ORDER",
                        savedOrder.getId());
                if (n != null) {
                    data.put("id", n.getId());
                    data.put("type", "ORDER");
                    data.put("referenceId", savedOrder.getId());
                }
                eventPublisher.publishEvent(new NotificationPushEvent(owner.getFcmToken(), title, body, data));
            }
        } catch (Exception e) {
            System.err.println("Failed to send order notification: " + e.getMessage());
        }

        return toResponse(savedOrder);
    }

    private double resolveEffectiveUnitPrice(MenuItem item) {
        double basePrice = item.getPrice() != null ? Math.max(0.0, item.getPrice()) : 0.0;
        Offer offer = item.getOffer();
        if (offer == null || !Boolean.TRUE.equals(offer.getIsActive()) || offer.getValue() == null || offer.getValue() <= 0) {
            return basePrice;
        }
        String rawType = offer.getType() != null ? offer.getType().trim() : "";
        String lowerType = rawType.toLowerCase();
        double val = offer.getValue();
        boolean isPercentage = lowerType.contains("percent") || rawType.endsWith("%");
        boolean isFixed = lowerType.contains("fixed") || lowerType.contains("amount") || rawType.startsWith("$");
        double discounted = basePrice;
        if (isPercentage) {
            discounted = Math.max(0.0, basePrice * (1.0 - val / 100.0));
        } else if (isFixed) {
            discounted = Math.max(0.0, basePrice - val);
        } else if (val <= 100.0) {
            discounted = Math.max(0.0, basePrice * (1.0 - val / 100.0));
        } else {
            discounted = Math.max(0.0, basePrice - val);
        }
        return roundTwoDecimals(discounted);
    }

    private double roundTwoDecimals(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    // ─── Customer Queries ────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<OrderResponse> getOrdersByCustomer(String customerId) {
        if (!userRepository.existsById(customerId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found: " + customerId);
        }
        return orderRepository.findTop50ByCustomer_IdOrderByOrderPlacedAtDesc(customerId)
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getAllOrders() {
        return orderRepository.findTop200ByOrderByOrderPlacedAtDesc()
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public OrderResponse getOrderById(String orderId) {
        Order order = orderRepository.findWithDetailsById(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found: " + orderId));
        return toResponse(order);
    }

    // ─── Provider Queries ────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public List<OrderResponse> getOrdersByRestaurant(String restaurantId) {
        if (!restaurantRepository.existsById(restaurantId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Restaurant not found: " + restaurantId);
        }
        return orderRepository.findTop50ByRestaurant_IdOrderByOrderPlacedAtDesc(restaurantId)
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getOrdersByHomeFoodProvider(String providerId) {
        if (!homeFoodRepository.existsById(providerId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "HomeFood provider not found: " + providerId);
        }
        return orderRepository.findTop50ByHomeFoodProvider_IdOrderByOrderPlacedAtDesc(providerId)
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getOrdersByPartner(String token) {
        User user = userService.getUserByToken(token);
        System.out
                .println("DEBUG: Fetching orders for partner user: " + user.getEmail() + " (ID: " + user.getId() + ")");

        Optional<Restaurant> restaurant = restaurantRepository.findByOwnerId(user.getId());
        if (restaurant.isPresent()) {
            System.out.println("DEBUG: User is a Restaurant owner: " + restaurant.get().getName());
            return getOrdersByRestaurant(restaurant.get().getId());
        }

        Optional<HomeFoodProvider> homefood = homeFoodRepository.findByOwnerId(user.getId());
        if (homefood.isPresent()) {
            System.out.println("DEBUG: User is a HomeFood provider: " + homefood.get().getBrandName());
            return getOrdersByHomeFoodProvider(homefood.get().getId());
        }

        System.out.println("DEBUG: No partner profile (Restaurant/HomeFood) found for user ID: " + user.getId()
                + " - returning empty orders list.");
        return new ArrayList<>();
    }

    // ─── Status Update ───

    @Transactional
    public OrderResponse updateOrderStatus(String orderId, String status) {
        if (!VALID_STATUSES.contains(status)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Invalid status '" + status + "'. Allowed: " + VALID_STATUSES);
        }
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found: " + orderId));

        if ("Delivered".equals(order.getCurrentStatusId()) || "Cancelled".equals(order.getCurrentStatusId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Cannot update a terminal order (status: " + order.getCurrentStatusId() + ")");
        }

        order.setCurrentStatusId(status);
        Order updatedOrder = orderRepository.save(order);

        // ── Record History ──────────────────────────────────────────────────
        recordStatusHistory(updatedOrder, "PROVIDER", "Manual status update to " + status);

        // ── Send Notification to Customer on Status Change ──────────────────
        if (updatedOrder.getCustomer().getFcmToken() != null) {
            try {
                String title = "";
                String body = "";
                java.util.Map<String, String> data = new java.util.HashMap<>();
                data.put("orderId", updatedOrder.getId());
                data.put("status", status);

                switch (status) {
                    case "Provider Confirmed":
                        title = "Order Confirmed by Provider! ✨";
                        body = "Chef confirmed your order from " + toResponse(updatedOrder).getSourceName()
                                + ". Please complete payment to start cooking!";
                        data.put("action", "ORDER_CONFIRMED");
                        break;
                    case "Preparing":
                        title = "Your food is being prepared! 🍳";
                        body = "The kitchen has started cooking your delicious meal.";
                        data.put("action", "ORDER_STATUS_UPDATE");
                        break;
                    case "Preparation Completed":
                        title = "Meal is Ready! 🍱";
                        body = "Your order has been packed and is ready for pickup/delivery.";
                        data.put("action", "ORDER_STATUS_UPDATE");
                        break;
                    case "Out for Delivery":
                        title = "Your order is on the way! 🛵";
                        body = "The delivery partner is bringing your meal to you.";
                        data.put("action", "ORDER_STATUS_UPDATE");
                        break;
                    case "Delivered":
                        title = "Enjoy your meal! 🍴";
                        body = "Your order was successfully delivered. Don't forget to rate your experience!";
                        data.put("action", "ORDER_DELIVERED");
                        break;
                }

                if (!title.isEmpty()) {
                    Notification n = notificationHistoryService.saveNotification(updatedOrder.getCustomer().getId(),
                            title, body, "ORDER", updatedOrder.getId());
                    if (n != null) {
                        data.put("id", n.getId());
                        data.put("type", "ORDER");
                        data.put("referenceId", updatedOrder.getId());
                    }
                    eventPublisher.publishEvent(new NotificationPushEvent(updatedOrder.getCustomer().getFcmToken(), title, body, data));
                }
            } catch (Exception e) {
                System.err.println("Failed to send status update notification: " + e.getMessage());
            }
        }

        return toResponse(updatedOrder);
    }

    @Transactional
    public OrderResponse cancelOrder(String orderId, String reason, String cancelledBy) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found: " + orderId));

        if ("Delivered".equals(order.getCurrentStatusId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot cancel a delivered order");
        }
        if ("Cancelled".equals(order.getCurrentStatusId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Order is already cancelled");
        }

        order.setCurrentStatusId("Cancelled");
        order.setCancellationReason(reason);
        order.setCancelledBy(cancelledBy != null ? cancelledBy : "Customer");

        Order savedOrder = orderRepository.save(order);
        recordStatusHistory(savedOrder, cancelledBy != null ? cancelledBy : "SYSTEM", "Order cancelled: " + reason);

        // ── Notify other party of cancellation ──────────────────────
        try {
            User notifyUser = null;
            String title = "Order Cancelled 🚫";
            String body = "An order has been cancelled: " + reason;

            if ("Customer".equalsIgnoreCase(cancelledBy)) {
                // Notify provider
                if (savedOrder.getRestaurant() != null) {
                    notifyUser = savedOrder.getRestaurant().getOwner();
                } else if (savedOrder.getHomeFoodProvider() != null) {
                    notifyUser = savedOrder.getHomeFoodProvider().getOwner();
                }
                body = "Customer cancelled their order: " + reason;
            } else {
                // Provider cancelled, notify customer
                notifyUser = savedOrder.getCustomer();
                body = "The provider has cancelled your order: " + reason;
            }

            if (notifyUser != null && notifyUser.getFcmToken() != null) {
                java.util.Map<String, String> data = new java.util.HashMap<>();
                data.put("orderId", savedOrder.getId());
                data.put("status", "Cancelled");

                Notification n = notificationHistoryService.saveNotification(notifyUser.getId(), title, body, "ORDER",
                        savedOrder.getId());
                if (n != null) {
                    data.put("id", n.getId());
                    data.put("type", "ORDER");
                    data.put("referenceId", savedOrder.getId());
                }
                eventPublisher.publishEvent(new NotificationPushEvent(notifyUser.getFcmToken(), title, body, data));
            }
        } catch (Exception e) {
            System.err.println("Failed to notify of cancellation: " + e.getMessage());
        }

        return toResponse(savedOrder);
    }

    @Transactional
    public OrderResponse updatePaymentStatus(String orderId, String paymentStatus) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found: " + orderId));

        order.setPaymentStatus(paymentStatus);

        if ("Paid".equalsIgnoreCase(paymentStatus) || "Completed".equalsIgnoreCase(paymentStatus)) {
            order.setCurrentStatusId("Confirmed");
            // Notify Provider that payment is done!
            try {
                String ownerId = null;
                if (order.getRestaurant() != null && order.getRestaurant().getOwner() != null) {
                    ownerId = order.getRestaurant().getOwner().getId();
                } else if (order.getHomeFoodProvider() != null && order.getHomeFoodProvider().getOwner() != null) {
                    ownerId = order.getHomeFoodProvider().getOwner().getId();
                }

                if (ownerId != null) {
                    userRepository.findById(ownerId).ifPresent(owner -> {
                        if (owner.getFcmToken() != null) {
                            String title = "New Paid Order! 💰";
                            String body = "An order of $" + order.getTotalAmount()
                                    + " was just paid. Please start preparation!";

                            java.util.Map<String, String> data = new java.util.HashMap<>();
                            data.put("orderId", order.getId());
                            data.put("action", "PAYMENT_DONE");

                            Notification n = notificationHistoryService.saveNotification(owner.getId(), title, body,
                                    "ORDER", order.getId());
                            if (n != null) {
                                data.put("id", n.getId());
                                data.put("type", "ORDER");
                                data.put("referenceId", order.getId());
                            }
                            eventPublisher.publishEvent(new NotificationPushEvent(owner.getFcmToken(), title, body, data));
                        }
                    });
                }
            } catch (Exception e) {
                System.err.println("Failed to notify provider of payment: " + e.getMessage());
            }
        }

        Order savedOrder = orderRepository.save(order);
        recordStatusHistory(savedOrder, "SYSTEM", "Payment status updated to " + paymentStatus);
        return toResponse(savedOrder);
    }

    // ─── Mapper ───────────────────────────────────────────────────────────────

    private OrderResponse toResponse(Order order) {
        String sourceName = "Unknown";
        String sourceId = null;

        if ("Restaurant".equalsIgnoreCase(order.getSourceType()) && order.getRestaurant() != null) {
            sourceName = order.getRestaurant().getName();
            sourceId = order.getRestaurant().getId();
        } else if ("HomeFood".equalsIgnoreCase(order.getSourceType()) && order.getHomeFoodProvider() != null) {
            sourceName = order.getHomeFoodProvider().getBrandName();
            sourceId = order.getHomeFoodProvider().getId();
        }

        List<OrderItemResponse> itemResponses = new ArrayList<>();
        if (order.getItems() != null) {
            itemResponses = order.getItems().stream().map(item -> OrderItemResponse.builder()
                    .id(item.getId())
                    .itemName(item.getItemName())
                    .itemType(item.getItemType())
                    .itemRefId(item.getItemRefId())
                    .quantity(item.getQuantity())
                    .unitPrice(item.getUnitPrice())
                    .totalPrice(item.getTotalPrice())
                    .build()).collect(Collectors.toList());
        }

        return OrderResponse.builder()
                .id(order.getId())
                .customerId(order.getCustomer().getId())
                .customerName(order.getCustomer().getName())
                .sourceType(order.getSourceType())
                .sourceId(sourceId)
                .sourceName(sourceName)
                .currentStatusId(order.getCurrentStatusId())
                .orderPlacedAt(order.getOrderPlacedAt())
                .expectedDeliveryAt(order.getExpectedDeliveryAt())
                .deliveryAddress(order.getDeliveryAddress())
                .subtotalAmount(order.getSubtotalAmount())
                .taxAmount(order.getTaxAmount())
                .deliveryFee(order.getDeliveryFee())
                .platformFee(order.getPlatformFee())
                .discountAmount(order.getDiscountAmount())
                .totalAmount(order.getTotalAmount())
                .paymentMethod(order.getPaymentMethod())
                .paymentStatus(order.getPaymentStatus())
                .orderNotes(order.getOrderNotes())
                .cancellationReason(order.getCancellationReason())
                .cancelledBy(order.getCancelledBy())
                .items(itemResponses)
                .build();
    }

    private void recordStatusHistory(Order order, String changedBy, String reason) {
        try {
            OrderStatusHistory history = OrderStatusHistory.builder()
                    .orderId(order.getId())
                    .statusId(order.getCurrentStatusId())
                    .changedAt(LocalDateTime.now())
                    .changedBy(changedBy)
                    .reason(reason)
                    .build();
            historyRepository.save(history);
        } catch (Exception e) {
            System.err.println("Failed to record status history: " + e.getMessage());
        }
    }
}
