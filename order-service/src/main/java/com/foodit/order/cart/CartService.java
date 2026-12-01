package com.foodit.order.cart;

import com.foodit.order.cart.dto.AddCartItemRequest;
import com.foodit.order.cart.dto.CartItemDto;
import com.foodit.order.cart.dto.CartResponse;
import com.foodit.order.catalogclient.CoreCatalogClient;
import com.foodit.order.catalogclient.InternalMenuItemDto;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Service
public class CartService {

    private final CartItemRepository cartItemRepository;
    private final CoreCatalogClient catalogClient;

    public CartService(CartItemRepository cartItemRepository, CoreCatalogClient catalogClient) {
        this.cartItemRepository = cartItemRepository;
        this.catalogClient = catalogClient;
    }

    public CartResponse getCart(UUID userId) {
        List<CartItem> items = cartItemRepository.findByUserIdOrderByCreatedAtAsc(userId);
        return toCartResponse(items);
    }

    @Transactional
    public CartResponse addItem(UUID userId, AddCartItemRequest request) {
        InternalMenuItemDto menuItem = catalogClient.fetchMenuItem(request.menuItemId());
        if (!menuItem.available()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Menu item is currently unavailable");
        }

        CartItem item = cartItemRepository.findByUserIdAndMenuItemId(userId, menuItem.id())
                .map(existing -> {
                    existing.setQuantity(existing.getQuantity() + request.quantity());
                    existing.setName(menuItem.name());
                    existing.setPrice(menuItem.price());
                    return existing;
                })
                .orElseGet(() -> new CartItem(
                        UUID.randomUUID(),
                        userId,
                        menuItem.restaurantId(),
                        menuItem.id(),
                        menuItem.name(),
                        menuItem.price(),
                        request.quantity()
                ));

        cartItemRepository.save(item);
        return getCart(userId);
    }

    @Transactional
    public CartResponse updateQuantity(UUID userId, UUID cartItemId, int quantity) {
        CartItem item = cartItemRepository.findById(cartItemId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cart item not found"));

        if (!item.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your cart item");
        }

        item.setQuantity(quantity);
        cartItemRepository.save(item);
        return getCart(userId);
    }

    @Transactional
    public CartResponse removeItem(UUID userId, UUID cartItemId) {
        CartItem item = cartItemRepository.findById(cartItemId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cart item not found"));

        if (!item.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your cart item");
        }

        cartItemRepository.delete(item);
        return getCart(userId);
    }

    private CartResponse toCartResponse(List<CartItem> items) {
        UUID restaurantId = items.isEmpty() ? null : items.getFirst().getRestaurantId();
        List<CartItemDto> dtos = items.stream()
                .map(item -> new CartItemDto(
                        item.getId(),
                        item.getRestaurantId(),
                        item.getMenuItemId(),
                        item.getName(),
                        item.getPrice(),
                        item.getQuantity(),
                        item.getPrice().multiply(BigDecimal.valueOf(item.getQuantity()))
                ))
                .toList();

        BigDecimal subtotal = dtos.stream()
                .map(CartItemDto::lineTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        int itemCount = dtos.stream().mapToInt(CartItemDto::quantity).sum();
        return new CartResponse(restaurantId, dtos, subtotal, itemCount);
    }
}
