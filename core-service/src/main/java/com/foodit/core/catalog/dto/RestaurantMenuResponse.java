package com.foodit.core.catalog.dto;

import java.util.List;

public record RestaurantMenuResponse(
        RestaurantDto restaurant,
        List<MenuCategoryDto> categories
) {
}
