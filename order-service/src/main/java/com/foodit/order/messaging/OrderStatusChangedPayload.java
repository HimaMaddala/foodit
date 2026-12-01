package com.foodit.order.messaging;

import com.foodit.order.order.OrderStatus;
import com.foodit.order.order.PaymentStatus;

import java.time.Instant;
import java.util.UUID;

public record OrderStatusChangedPayload(
        UUID eventId,
        String eventType,
        Instant occurredAt,
        UUID orderId,
        int version,
        UUID restaurantId,
        OrderStatus previousStatus,
        OrderStatus newStatus
) {
}
