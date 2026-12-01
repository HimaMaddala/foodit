package com.foodit.core.internal;

import java.math.BigDecimal;
import java.util.UUID;

public record InternalMenuItemResponse(
        UUID id,
        UUID restaurantId,
        String name,
        BigDecimal price,
        boolean available
) {
}
