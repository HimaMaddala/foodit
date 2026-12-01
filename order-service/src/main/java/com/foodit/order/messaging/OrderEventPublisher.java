package com.foodit.order.messaging;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class OrderEventPublisher {

    public static final String TOPIC_ORDER_CREATED = "order.created";
    private static final Logger log = LoggerFactory.getLogger(OrderEventPublisher.class);

    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;

    public OrderEventPublisher(KafkaTemplate<String, String> kafkaTemplate, ObjectMapper objectMapper) {
        this.kafkaTemplate = kafkaTemplate;
        this.objectMapper = objectMapper;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onOrderCreated(OrderCreatedDomainEvent event) {
        OrderCreatedPayload payload = event.payload();
        String key = payload.orderId().toString();
        String json = toJson(payload);

        kafkaTemplate.send(TOPIC_ORDER_CREATED, key, json).whenComplete((result, ex) -> {
            if (ex != null) {
                log.error("Failed to publish {} for orderId={}", TOPIC_ORDER_CREATED, key, ex);
            } else {
                log.info("Published {} for orderId={} partition={} offset={}",
                        TOPIC_ORDER_CREATED,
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
