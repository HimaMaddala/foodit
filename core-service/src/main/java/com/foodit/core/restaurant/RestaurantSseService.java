package com.foodit.core.restaurant;

import com.foodit.core.restaurant.dto.RestaurantOrderDto;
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
public class RestaurantSseService {

    private static final Logger log = LoggerFactory.getLogger(RestaurantSseService.class);
    private final Map<UUID, List<SseEmitter>> emittersByRestaurant = new ConcurrentHashMap<>();

    public SseEmitter subscribe(UUID restaurantId) {
        SseEmitter emitter = new SseEmitter(0L);
        emittersByRestaurant.computeIfAbsent(restaurantId, k -> new CopyOnWriteArrayList<>()).add(emitter);

        emitter.onCompletion(() -> remove(restaurantId, emitter));
        emitter.onTimeout(() -> remove(restaurantId, emitter));
        emitter.onError(ex -> remove(restaurantId, emitter));

        try {
            emitter.send(SseEmitter.event().name("connected").data("ok"));
        } catch (IOException ex) {
            remove(restaurantId, emitter);
        }
        return emitter;
    }

    public void publish(RestaurantOrderDto order) {
        List<SseEmitter> emitters = emittersByRestaurant.get(order.restaurantId());
        if (emitters == null || emitters.isEmpty()) {
            return;
        }
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event().name("restaurant-order").data(order));
            } catch (IOException ex) {
                log.debug("Removing dead owner SSE emitter for restaurantId={}", order.restaurantId());
                remove(order.restaurantId(), emitter);
            }
        }
    }

    private void remove(UUID restaurantId, SseEmitter emitter) {
        List<SseEmitter> list = emittersByRestaurant.get(restaurantId);
        if (list != null) {
            list.remove(emitter);
            if (list.isEmpty()) {
                emittersByRestaurant.remove(restaurantId);
            }
        }
    }
}
