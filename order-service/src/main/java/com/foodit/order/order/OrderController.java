package com.foodit.order.order;

import com.foodit.order.order.dto.CheckoutRequest;
import com.foodit.order.order.dto.OrderResponse;
import com.foodit.order.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;
    private final CustomerOrderSseService sseService;

    public OrderController(OrderService orderService, CustomerOrderSseService sseService) {
        this.orderService = orderService;
        this.sseService = sseService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public OrderResponse checkout(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody CheckoutRequest request
    ) {
        return orderService.checkout(user.userId(), request);
    }

    @PostMapping("/{id}/pay")
    public OrderResponse pay(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable UUID id
    ) {
        return orderService.pay(user.userId(), id);
    }

    @GetMapping
    public List<OrderResponse> listOrders(@AuthenticationPrincipal AuthenticatedUser user) {
        return orderService.listCustomerOrders(user.userId());
    }

    @GetMapping("/{id}")
    public OrderResponse getOrder(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable UUID id
    ) {
        return orderService.getCustomerOrder(user.userId(), id);
    }

    @GetMapping(value = "/{id}/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamOrder(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable UUID id
    ) {
        Order order = orderService.getOwnedCustomerOrder(user.userId(), id);
        return sseService.subscribe(order.getId(), order.getStatus(), order.getPaymentStatus(), order.getVersion());
    }
}
