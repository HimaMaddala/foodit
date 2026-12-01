package com.foodit.order.order;

import com.foodit.order.cart.CartItem;
import com.foodit.order.cart.CartItemRepository;
import com.foodit.order.messaging.OrderCreatedDomainEvent;
import com.foodit.order.messaging.OrderCreatedPayload;
import com.foodit.order.messaging.OrderStatusChangedDomainEvent;
import com.foodit.order.messaging.OrderStatusChangedPayload;
import com.foodit.order.order.dto.CheckoutRequest;
import com.foodit.order.order.dto.OrderItemDto;
import com.foodit.order.order.dto.OrderResponse;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class OrderService {

    private final OrderRepository orderRepository;
    private final CartItemRepository cartItemRepository;
    private final OrderStateMachine stateMachine;
    private final ApplicationEventPublisher eventPublisher;

    public OrderService(
            OrderRepository orderRepository,
            CartItemRepository cartItemRepository,
            OrderStateMachine stateMachine,
            ApplicationEventPublisher eventPublisher
    ) {
        this.orderRepository = orderRepository;
        this.cartItemRepository = cartItemRepository;
        this.stateMachine = stateMachine;
        this.eventPublisher = eventPublisher;
    }

    @Transactional
    public OrderResponse checkout(UUID customerId, CheckoutRequest request) {
        List<CartItem> cartItems = cartItemRepository.findByUserIdOrderByCreatedAtAsc(customerId);
        if (cartItems.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cart is empty");
        }

        long restaurantCount = cartItems.stream()
                .map(CartItem::getRestaurantId)
                .distinct()
                .count();
        if (restaurantCount > 1) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Cart contains items from multiple restaurants"
            );
        }

        UUID restaurantId = cartItems.getFirst().getRestaurantId();
        BigDecimal totalAmount = cartItems.stream()
                .map(i -> i.getPrice().multiply(BigDecimal.valueOf(i.getQuantity())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Order order = new Order(
                UUID.randomUUID(),
                customerId,
                restaurantId,
                OrderStatus.PENDING_PAYMENT,
                PaymentStatus.PENDING,
                request.deliveryAddress().trim(),
                totalAmount,
                1
        );

        for (CartItem cartItem : cartItems) {
            order.addItem(new OrderItem(
                    UUID.randomUUID(),
                    cartItem.getMenuItemId(),
                    cartItem.getName(),
                    cartItem.getPrice(),
                    cartItem.getQuantity()
            ));
        }

        Order saved = orderRepository.save(order);
        cartItemRepository.deleteByUserId(customerId);
        return toResponse(saved);
    }

    @Transactional
    public OrderResponse pay(UUID customerId, UUID orderId) {
        Order order = getOwnedCustomerOrder(customerId, orderId);
        stateMachine.validateTransition(order.getStatus(), OrderStatus.PLACED);

        order.setPaymentStatus(PaymentStatus.PAID);
        order.setStatus(OrderStatus.PLACED);
        order.setVersion(order.getVersion() + 1);

        Order saved = orderRepository.save(order);

        List<OrderItemDto> itemDtos = saved.getItems().stream()
                .map(i -> new OrderItemDto(i.getMenuItemId(), i.getName(), i.getPrice(), i.getQuantity()))
                .toList();

        OrderCreatedPayload payload = new OrderCreatedPayload(
                UUID.randomUUID(),
                "ORDER_CREATED",
                Instant.now(),
                saved.getId(),
                saved.getVersion(),
                saved.getCustomerId(),
                saved.getRestaurantId(),
                saved.getTotalAmount(),
                itemDtos
        );
        eventPublisher.publishEvent(new OrderCreatedDomainEvent(payload));

        return toResponse(saved);
    }

    @Transactional
    public OrderResponse updateStatus(UUID ownerRestaurantId, UUID orderId, OrderStatus targetStatus) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));

        if (ownerRestaurantId == null || !order.getRestaurantId().equals(ownerRestaurantId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Order belongs to another restaurant");
        }

        OrderStatus previousStatus = order.getStatus();
        stateMachine.validateTransition(previousStatus, targetStatus);

        order.setStatus(targetStatus);
        order.setVersion(order.getVersion() + 1);
        Order saved = orderRepository.save(order);

        OrderStatusChangedPayload payload = new OrderStatusChangedPayload(
                UUID.randomUUID(),
                "ORDER_STATUS_CHANGED",
                Instant.now(),
                saved.getId(),
                saved.getVersion(),
                saved.getRestaurantId(),
                previousStatus,
                saved.getStatus()
        );
        eventPublisher.publishEvent(new OrderStatusChangedDomainEvent(
                payload,
                saved.getPaymentStatus(),
                saved.getCustomerId(),
                saved.getTotalAmount()
        ));

        return toResponse(saved);
    }

    public List<OrderResponse> listCustomerOrders(UUID customerId) {
        return orderRepository.findByCustomerIdOrderByCreatedAtDesc(customerId).stream()
                .map(this::toResponse)
                .toList();
    }

    public OrderResponse getCustomerOrder(UUID customerId, UUID orderId) {
        return toResponse(getOwnedCustomerOrder(customerId, orderId));
    }

    public Order getOwnedCustomerOrder(UUID customerId, UUID orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));

        if (!order.getCustomerId().equals(customerId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your order");
        }
        return order;
    }

    private OrderResponse toResponse(Order order) {
        List<OrderItemDto> items = order.getItems().stream()
                .map(i -> new OrderItemDto(i.getMenuItemId(), i.getName(), i.getPrice(), i.getQuantity()))
                .toList();

        return new OrderResponse(
                order.getId(),
                order.getCustomerId(),
                order.getRestaurantId(),
                order.getStatus(),
                order.getPaymentStatus(),
                order.getDeliveryAddress(),
                order.getTotalAmount(),
                order.getVersion(),
                order.getCreatedAt(),
                items
        );
    }
}
