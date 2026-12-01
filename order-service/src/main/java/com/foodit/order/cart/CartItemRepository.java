package com.foodit.order.cart;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CartItemRepository extends JpaRepository<CartItem, UUID> {
    List<CartItem> findByUserIdOrderByCreatedAtAsc(UUID userId);
    Optional<CartItem> findByUserIdAndMenuItemId(UUID userId, UUID menuItemId);
    void deleteByUserId(UUID userId);
}
