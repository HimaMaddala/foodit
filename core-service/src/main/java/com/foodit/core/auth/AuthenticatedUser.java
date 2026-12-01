package com.foodit.core.auth;

import java.util.UUID;

public record AuthenticatedUser(
        UUID userId,
        String email,
        Role role,
        UUID restaurantId
) {
}
