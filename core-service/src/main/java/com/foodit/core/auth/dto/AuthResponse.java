package com.foodit.core.auth.dto;

import com.foodit.core.auth.Role;

import java.util.UUID;

public record AuthResponse(
        String token,
        UUID userId,
        String name,
        String email,
        Role role,
        UUID restaurantId
) {
}
