package com.foodit.order.messaging;

import com.foodit.order.order.dto.OrderItemDto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record OrderCreatedPayload(
        UUID eventId,
        String eventType,
        Instant occurredAt,
        UUID orderId,
        int version,
        UUID customerId,
        UUID restaurantId,
        BigDecimal totalAmount,
        List<OrderItemDto> items
) {
}
