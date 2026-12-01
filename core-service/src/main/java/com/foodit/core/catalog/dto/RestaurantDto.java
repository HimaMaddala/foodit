package com.foodit.core.catalog.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record RestaurantDto(
        UUID id,
        String name,
        String cuisine,
        BigDecimal rating,
        String imageUrl
) {
}
