package com.foodit.order.order;

import com.foodit.order.order.OrderStatus;
import com.foodit.order.order.PaymentStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

@Service
public class CustomerOrderSseService {

    private static final Logger log = LoggerFactory.getLogger(CustomerOrderSseService.class);
    private final Map<UUID, List<SseEmitter>> emitters = new ConcurrentHashMap<>();

    public SseEmitter subscribe(UUID orderId, OrderStatus currentStatus, PaymentStatus paymentStatus, int version) {
        SseEmitter emitter = new SseEmitter(0L);
        emitters.computeIfAbsent(orderId, k -> new CopyOnWriteArrayList<>()).add(emitter);

        emitter.onCompletion(() -> remove(orderId, emitter));
        emitter.onTimeout(() -> remove(orderId, emitter));
        emitter.onError(ex -> remove(orderId, emitter));

        sendToEmitter(orderId, emitter, new OrderSseEvent(orderId, currentStatus, paymentStatus, version));
        return emitter;
    }

    public void publish(UUID orderId, OrderStatus status, PaymentStatus paymentStatus, int version) {
        List<SseEmitter> list = emitters.get(orderId);
        if (list == null || list.isEmpty()) {
            return;
        }
        OrderSseEvent event = new OrderSseEvent(orderId, status, paymentStatus, version);
        for (SseEmitter emitter : list) {
            sendToEmitter(orderId, emitter, event);
        }
    }

    private void sendToEmitter(UUID orderId, SseEmitter emitter, OrderSseEvent event) {
        try {
            emitter.send(SseEmitter.event().name("order-status").data(event));
        } catch (IOException ex) {
            log.debug("Removing dead SSE emitter for orderId={}", orderId);
            remove(orderId, emitter);
        }
    }

    private void remove(UUID orderId, SseEmitter emitter) {
        List<SseEmitter> list = emitters.get(orderId);
        if (list != null) {
            list.remove(emitter);
            if (list.isEmpty()) {
                emitters.remove(orderId);
            }
        }
    }

    public record OrderSseEvent(UUID orderId, OrderStatus status, PaymentStatus paymentStatus, int version) {
    }
}
