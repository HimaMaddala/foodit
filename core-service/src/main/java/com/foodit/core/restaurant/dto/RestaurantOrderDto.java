package com.foodit.core.restaurant.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record RestaurantOrderDto(
        UUID orderId,
        UUID restaurantId,
        String status,
        int version,
        BigDecimal totalAmount,
        List<RestaurantOrderItemDto> items,
        Instant createdAt,
        Instant updatedAt
) {
}
