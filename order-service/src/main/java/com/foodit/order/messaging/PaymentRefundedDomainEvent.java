package com.foodit.order.messaging;

import com.foodit.order.order.OrderStatus;
import com.foodit.order.order.PaymentStatus;

public record PaymentRefundedDomainEvent(
        PaymentRefundPayload payload,
        OrderStatus orderStatus,
        PaymentStatus paymentStatus
) {
}
