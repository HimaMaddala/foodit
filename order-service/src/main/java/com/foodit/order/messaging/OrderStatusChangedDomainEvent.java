package com.foodit.order.messaging;

import com.foodit.order.order.PaymentStatus;

import java.math.BigDecimal;
import java.util.UUID;

public record OrderStatusChangedDomainEvent(
        OrderStatusChangedPayload payload,
        PaymentStatus paymentStatus,
        UUID customerId,
        BigDecimal totalAmount
) {
}
