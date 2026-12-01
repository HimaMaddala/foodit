package com.foodit.order.messaging;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record PaymentRefundPayload(
        UUID eventId,
        String eventType,
        Instant occurredAt,
        UUID orderId,
        int version,
        UUID customerId,
        UUID restaurantId,
        BigDecimal amount
) {
}
