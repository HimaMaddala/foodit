package com.foodit.order.order.dto;

import com.foodit.order.order.OrderStatus;
import com.foodit.order.order.PaymentStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record OrderResponse(
        UUID id,
        UUID customerId,
        UUID restaurantId,
        OrderStatus status,
        PaymentStatus paymentStatus,
        String deliveryAddress,
        BigDecimal totalAmount,
        int version,
        Instant createdAt,
        List<OrderItemDto> items
) {
}
