package com.foodit.order.security;

import java.util.UUID;

public record AuthenticatedUser(
        UUID userId,
        String email,
        String role,
        UUID restaurantId
) {
}
