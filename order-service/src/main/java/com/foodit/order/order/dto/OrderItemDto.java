package com.foodit.order.order.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record OrderItemDto(
        UUID menuItemId,
        String name,
        BigDecimal price,
        int quantity
) {
}
