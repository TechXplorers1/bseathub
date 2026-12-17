package com.eathub.common.dto;

public record RestaurantSummaryProjection(
        String id,
        String ownerId,
        String name,
        String description,
        String cuisine,
        String type,
        String slug,
        Double rating,
        Integer reviewsCount,
        Boolean isOpen,
        String workingHours,
        String businessModel,
        Integer avgDeliveryTime,
        Double baseDeliveryFee,
        String imageId,
        String coverImageId,
        String addressLine1,
        String addressLine2,
        String city,
        String state,
        String postalCode,
        String country,
        Double latitude,
        Double longitude
) {}
