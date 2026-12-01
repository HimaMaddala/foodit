package com.foodit.core.restaurant;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.foodit.core.auth.AuthenticatedUser;
import com.foodit.core.auth.Role;
import com.foodit.core.restaurant.dto.RestaurantOrderDto;
import com.foodit.core.restaurant.dto.RestaurantOrderItemDto;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/restaurant/orders")
public class RestaurantOrderController {

    private final RestaurantOrderRepository orderRepository;
    private final RestaurantSseService sseService;
    private final ObjectMapper objectMapper;

    public RestaurantOrderController(
            RestaurantOrderRepository orderRepository,
            RestaurantSseService sseService,
            ObjectMapper objectMapper
    ) {
        this.orderRepository = orderRepository;
        this.sseService = sseService;
        this.objectMapper = objectMapper;
    }

    @GetMapping
    public List<RestaurantOrderDto> listOrders(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String status
    ) {
        UUID restaurantId = requireOwnerRestaurant(user);
        return orderRepository.findByRestaurantIdOrderByUpdatedAtDesc(restaurantId).stream()
                .filter(o -> status == null || status.isBlank() || o.getStatus().equalsIgnoreCase(status))
                .map(this::toDto)
                .toList();
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamOrders(@AuthenticationPrincipal AuthenticatedUser user) {
        UUID restaurantId = requireOwnerRestaurant(user);
        return sseService.subscribe(restaurantId);
    }

    private UUID requireOwnerRestaurant(AuthenticatedUser user) {
        if (user == null || user.role() != Role.RESTAURANT_OWNER || user.restaurantId() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Restaurant owner access required");
        }
        return user.restaurantId();
    }

    public RestaurantOrderDto toDto(RestaurantOrder order) {
        List<RestaurantOrderItemDto> items;
        try {
            items = objectMapper.readValue(order.getItemsJson(), new TypeReference<>() {});
        } catch (Exception e) {
            items = List.of();
        }
        return new RestaurantOrderDto(
                order.getOrderId(),
                order.getRestaurantId(),
                order.getStatus(),
                order.getVersion(),
                order.getTotalAmount(),
                items,
                order.getCreatedAt(),
                order.getUpdatedAt()
        );
    }
}
