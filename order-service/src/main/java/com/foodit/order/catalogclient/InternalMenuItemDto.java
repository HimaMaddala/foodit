package com.foodit.order.catalogclient;

import java.math.BigDecimal;
import java.util.UUID;

public record InternalMenuItemDto(
        UUID id,
        UUID restaurantId,
        String name,
        BigDecimal price,
        boolean available
) {
}
