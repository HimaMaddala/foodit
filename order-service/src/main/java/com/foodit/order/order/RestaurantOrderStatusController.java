package com.foodit.order.order;

import com.foodit.order.order.dto.OrderResponse;
import com.foodit.order.order.dto.UpdateOrderStatusRequest;
import com.foodit.order.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@RestController
@RequestMapping("/api/restaurant/orders")
public class RestaurantOrderStatusController {

    private final OrderService orderService;

    public RestaurantOrderStatusController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PatchMapping("/{id}/status")
    public OrderResponse updateStatus(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateOrderStatusRequest request
    ) {
        if (!"RESTAURANT_OWNER".equals(user.role())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Owner role required");
        }
        return orderService.updateStatus(user.restaurantId(), id, request.status());
    }
}
