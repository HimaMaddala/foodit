package com.foodit.core.catalog.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record MenuItemDto(
        UUID id,
        UUID restaurantId,
        String name,
        String category,
        BigDecimal price,
        boolean available
) {
}
