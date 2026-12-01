package com.foodit.core.messaging;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.foodit.core.restaurant.RestaurantOrder;
import com.foodit.core.restaurant.RestaurantOrderController;
import com.foodit.core.restaurant.RestaurantOrderRepository;
import com.foodit.core.restaurant.RestaurantSseService;
import com.foodit.core.restaurant.dto.RestaurantOrderItemDto;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Component
public class RestaurantOrderConsumer {

    private static final Logger log = LoggerFactory.getLogger(RestaurantOrderConsumer.class);

    private final ObjectMapper objectMapper;
    private final ProcessedEventRepository processedEventRepository;
    private final RestaurantOrderRepository orderRepository;
    private final RestaurantSseService sseService;
    private final RestaurantOrderController orderController;

    public RestaurantOrderConsumer(
            ObjectMapper objectMapper,
            ProcessedEventRepository processedEventRepository,
            RestaurantOrderRepository orderRepository,
            RestaurantSseService sseService,
            RestaurantOrderController orderController
    ) {
        this.objectMapper = objectMapper;
        this.processedEventRepository = processedEventRepository;
        this.orderRepository = orderRepository;
        this.sseService = sseService;
        this.orderController = orderController;
    }

    @KafkaListener(topics = "order.created", groupId = "core-read-model")
    @Transactional
    public void onOrderCreated(String message) throws Exception {
        OrderCreatedEvent event = objectMapper.readValue(message, OrderCreatedEvent.class);
        if (processedEventRepository.existsById(event.eventId())) {
            log.info("Skipped duplicate eventId={} on topic=order.created", event.eventId());
            return;
        }

        String itemsJson = objectMapper.writeValueAsString(event.items() != null ? event.items() : List.of());
        Instant now = event.occurredAt() != null ? event.occurredAt() : Instant.now();

        RestaurantOrder order = orderRepository.findById(event.orderId())
                .map(existing -> {
                    existing.setTotalAmount(event.totalAmount());
                    existing.setItemsJson(itemsJson);
                    if (event.version() > existing.getVersion()) {
                        existing.setStatus("PLACED");
                        existing.setVersion(event.version());
                        existing.setUpdatedAt(now);
                    }
                    return existing;
                })
                .orElseGet(() -> new RestaurantOrder(
                        event.orderId(),
                        event.restaurantId(),
                        "PLACED",
                        event.version(),
                        event.totalAmount(),
                        itemsJson,
                        now,
                        now
                ));

        RestaurantOrder saved = orderRepository.save(order);
        processedEventRepository.save(new ProcessedEvent(event.eventId(), "order.created"));
        sseService.publish(orderController.toDto(saved));
        log.info("Upserted read model from order.created orderId={} version={}", saved.getOrderId(), saved.getVersion());
    }

    @KafkaListener(topics = "order.status-changed", groupId = "core-read-model")
    @Transactional
    public void onOrderStatusChanged(String message) throws Exception {
        OrderStatusChangedEvent event = objectMapper.readValue(message, OrderStatusChangedEvent.class);
        if (processedEventRepository.existsById(event.eventId())) {
            log.info("Skipped duplicate eventId={} on topic=order.status-changed", event.eventId());
            return;
        }

        Instant now = event.occurredAt() != null ? event.occurredAt() : Instant.now();
        boolean[] shouldPush = {false};

        RestaurantOrder order = orderRepository.findById(event.orderId())
                .map(existing -> {
                    if (event.version() > existing.getVersion()) {
                        existing.setStatus(event.newStatus());
                        existing.setVersion(event.version());
                        existing.setUpdatedAt(now);
                        shouldPush[0] = true;
                    } else {
                        log.info("Ignored stale status eventId={} orderId={} incomingVersion={} storedVersion={}",
                                event.eventId(), event.orderId(), event.version(), existing.getVersion());
                    }
                    return existing;
                })
                .orElseGet(() -> {
                    shouldPush[0] = true;
                    log.info("Creating placeholder read-model row for orderId={} status={} version={}",
                            event.orderId(), event.newStatus(), event.version());
                    return new RestaurantOrder(
                            event.orderId(),
                            event.restaurantId(),
                            event.newStatus(),
                            event.version(),
                            BigDecimal.ZERO,
                            "[]",
                            now,
                            now
                    );
                });

        if (shouldPush[0]) {
            RestaurantOrder saved = orderRepository.save(order);
            sseService.publish(orderController.toDto(saved));
        }

        processedEventRepository.save(new ProcessedEvent(event.eventId(), "order.status-changed"));
    }

    public record OrderCreatedEvent(
            UUID eventId,
            String eventType,
            Instant occurredAt,
            UUID orderId,
            int version,
            UUID customerId,
            UUID restaurantId,
            BigDecimal totalAmount,
            List<RestaurantOrderItemDto> items
    ) {
    }

    public record OrderStatusChangedEvent(
            UUID eventId,
            String eventType,
            Instant occurredAt,
            UUID orderId,
            int version,
            UUID restaurantId,
            String previousStatus,
            String newStatus
    ) {
    }
}
