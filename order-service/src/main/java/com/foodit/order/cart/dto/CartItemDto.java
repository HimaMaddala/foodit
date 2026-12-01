package com.foodit.order.cart.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record CartItemDto(
        UUID id,
        UUID restaurantId,
        UUID menuItemId,
        String name,
        BigDecimal price,
        int quantity,
        BigDecimal lineTotal
) {
}
