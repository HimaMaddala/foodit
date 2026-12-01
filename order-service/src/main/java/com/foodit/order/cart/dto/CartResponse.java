package com.foodit.order.cart.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record CartResponse(
        UUID restaurantId,
        List<CartItemDto> items,
        BigDecimal subtotal,
        int itemCount
) {
}
