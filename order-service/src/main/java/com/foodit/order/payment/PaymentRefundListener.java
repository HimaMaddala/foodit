package com.foodit.order.payment;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.foodit.order.messaging.OrderEventPublisher;
import com.foodit.order.messaging.PaymentRefundPayload;
import com.foodit.order.messaging.PaymentRefundedDomainEvent;
import com.foodit.order.messaging.ProcessedEvent;
import com.foodit.order.messaging.ProcessedEventRepository;
import com.foodit.order.order.Order;
import com.foodit.order.order.OrderRepository;
import com.foodit.order.order.PaymentStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Component
public class PaymentRefundListener {

    private static final Logger log = LoggerFactory.getLogger(PaymentRefundListener.class);

    private final ObjectMapper objectMapper;
    private final ProcessedEventRepository processedEventRepository;
    private final OrderRepository orderRepository;
    private final ApplicationEventPublisher eventPublisher;

    public PaymentRefundListener(
            ObjectMapper objectMapper,
            ProcessedEventRepository processedEventRepository,
            OrderRepository orderRepository,
            ApplicationEventPublisher eventPublisher
    ) {
        this.objectMapper = objectMapper;
        this.processedEventRepository = processedEventRepository;
        this.orderRepository = orderRepository;
        this.eventPublisher = eventPublisher;
    }

    @KafkaListener(topics = OrderEventPublisher.TOPIC_PAYMENT_REFUND_REQUESTED, groupId = "payment-refunder")
    @Transactional
    public void handleRefundRequested(String message) throws Exception {
        PaymentRefundPayload payload = objectMapper.readValue(message, PaymentRefundPayload.class);
        if (processedEventRepository.existsById(payload.eventId())) {
            log.info("Skipped duplicate refund eventId={}", payload.eventId());
            return;
        }

        Order order = orderRepository.findById(payload.orderId())
                .orElseThrow(() -> new IllegalStateException("Order not found for refund: " + payload.orderId()));

        if (order.getPaymentStatus() != PaymentStatus.REFUNDED) {
            order.setPaymentStatus(PaymentStatus.REFUNDED);
            orderRepository.save(order);
        }

        processedEventRepository.save(new ProcessedEvent(
                payload.eventId(),
                OrderEventPublisher.TOPIC_PAYMENT_REFUND_REQUESTED
        ));

        PaymentRefundPayload refundedPayload = new PaymentRefundPayload(
                UUID.randomUUID(),
                "PAYMENT_REFUNDED",
                Instant.now(),
                order.getId(),
                order.getVersion(),
                order.getCustomerId(),
                order.getRestaurantId(),
                order.getTotalAmount()
        );
        eventPublisher.publishEvent(new PaymentRefundedDomainEvent(
                refundedPayload,
                order.getStatus(),
                order.getPaymentStatus()
        ));

        log.info("Processed mock refund for orderId={}", order.getId());
    }
}
