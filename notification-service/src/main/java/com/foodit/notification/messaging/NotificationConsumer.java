package com.foodit.notification.messaging;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Component
public class NotificationConsumer {

    private static final Logger log = LoggerFactory.getLogger(NotificationConsumer.class);

    private final ObjectMapper objectMapper;
    private final ProcessedEventRepository processedEventRepository;

    public NotificationConsumer(ObjectMapper objectMapper, ProcessedEventRepository processedEventRepository) {
        this.objectMapper = objectMapper;
        this.processedEventRepository = processedEventRepository;
    }

    @KafkaListener(topics = "order.created", groupId = "notification-logger")
    @Transactional
    public void onOrderCreated(String message) throws Exception {
        JsonNode node = objectMapper.readTree(message);
        UUID eventId = UUID.fromString(node.get("eventId").asText());
        if (isDuplicate(eventId, "order.created")) return;

        String orderId = node.get("orderId").asText();
        String total = node.path("totalAmount").asText();
        log.info("NOTIFICATION: New order received for order {} (total={})", orderId, total);
        processedEventRepository.save(new ProcessedEvent(eventId, "order.created"));
    }

    @KafkaListener(topics = "order.status-changed", groupId = "notification-logger")
    @Transactional
    public void onOrderStatusChanged(String message) throws Exception {
        JsonNode node = objectMapper.readTree(message);
        UUID eventId = UUID.fromString(node.get("eventId").asText());
        if (isDuplicate(eventId, "order.status-changed")) return;

        String orderId = node.get("orderId").asText();
        String prev = node.path("previousStatus").asText();
        String next = node.path("newStatus").asText();
        log.info("NOTIFICATION: Order {} is now {} (was {})", orderId, next, prev);
        processedEventRepository.save(new ProcessedEvent(eventId, "order.status-changed"));
    }

    @KafkaListener(topics = "payment.refunded", groupId = "notification-logger")
    @Transactional
    public void onPaymentRefunded(String message) throws Exception {
        JsonNode node = objectMapper.readTree(message);
        UUID eventId = UUID.fromString(node.get("eventId").asText());
        if (isDuplicate(eventId, "payment.refunded")) return;

        String orderId = node.get("orderId").asText();
        String amount = node.path("amount").asText();
        log.info("NOTIFICATION: Refund issued for order {} (amount={})", orderId, amount);
        processedEventRepository.save(new ProcessedEvent(eventId, "payment.refunded"));
    }

    private boolean isDuplicate(UUID eventId, String topic) {
        if (processedEventRepository.existsById(eventId)) {
            log.info("NOTIFICATION: Skipped duplicate eventId={} on topic={}", eventId, topic);
            return true;
        }
        return false;
    }
}
