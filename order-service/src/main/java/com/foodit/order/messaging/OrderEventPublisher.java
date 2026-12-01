package com.foodit.order.messaging;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.foodit.order.order.CustomerOrderSseService;
import com.foodit.order.order.OrderStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.Instant;
import java.util.UUID;

@Component
public class OrderEventPublisher {

    public static final String TOPIC_ORDER_CREATED = "order.created";
    public static final String TOPIC_ORDER_STATUS_CHANGED = "order.status-changed";
    public static final String TOPIC_PAYMENT_REFUND_REQUESTED = "payment.refund-requested";
    public static final String TOPIC_PAYMENT_REFUNDED = "payment.refunded";

    private static final Logger log = LoggerFactory.getLogger(OrderEventPublisher.class);

    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;
    private final CustomerOrderSseService sseService;

    public OrderEventPublisher(
            KafkaTemplate<String, String> kafkaTemplate,
            ObjectMapper objectMapper,
            CustomerOrderSseService sseService
    ) {
        this.kafkaTemplate = kafkaTemplate;
        this.objectMapper = objectMapper;
        this.sseService = sseService;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onOrderCreated(OrderCreatedDomainEvent event) {
        OrderCreatedPayload payload = event.payload();
        send(TOPIC_ORDER_CREATED, payload.orderId().toString(), payload);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onOrderStatusChanged(OrderStatusChangedDomainEvent event) {
        OrderStatusChangedPayload payload = event.payload();
        String key = payload.orderId().toString();

        send(TOPIC_ORDER_STATUS_CHANGED, key, payload);
        sseService.publish(payload.orderId(), payload.newStatus(), event.paymentStatus(), payload.version());

        if (payload.newStatus() == OrderStatus.REJECTED) {
            PaymentRefundPayload refundRequest = new PaymentRefundPayload(
                    UUID.randomUUID(),
                    "PAYMENT_REFUND_REQUESTED",
                    Instant.now(),
                    payload.orderId(),
                    payload.version(),
                    event.customerId(),
                    payload.restaurantId(),
                    event.totalAmount()
            );
            send(TOPIC_PAYMENT_REFUND_REQUESTED, key, refundRequest);
        }
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onPaymentRefunded(PaymentRefundedDomainEvent event) {
        PaymentRefundPayload payload = event.payload();
        send(TOPIC_PAYMENT_REFUNDED, payload.orderId().toString(), payload);
        sseService.publish(payload.orderId(), event.orderStatus(), event.paymentStatus(), payload.version());
    }

    private void send(String topic, String key, Object payload) {
        String json = toJson(payload);
        kafkaTemplate.send(topic, key, json).whenComplete((result, ex) -> {
            if (ex != null) {
                log.error("Failed to publish {} for key={}", topic, key, ex);
            } else {
                log.info("Published {} for key={} partition={} offset={}",
                        topic,
                        key,
                        result.getRecordMetadata().partition(),
                        result.getRecordMetadata().offset());
            }
        });
    }

    private String toJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Failed to serialize Kafka event", e);
        }
    }
}
