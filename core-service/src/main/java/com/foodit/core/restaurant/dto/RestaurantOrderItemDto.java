package com.foodit.core.restaurant.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record RestaurantOrderItemDto(
        UUID menuItemId,
        String name,
        BigDecimal price,
        int quantity
) {
}
