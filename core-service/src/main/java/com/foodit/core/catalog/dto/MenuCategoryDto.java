package com.foodit.core.catalog.dto;

import java.util.List;

public record MenuCategoryDto(
        String category,
        List<MenuItemDto> items
) {
}
