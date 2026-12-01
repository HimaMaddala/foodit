package com.foodit.core.catalog;

import com.foodit.core.catalog.dto.MenuCategoryDto;
import com.foodit.core.catalog.dto.MenuItemDto;
import com.foodit.core.catalog.dto.RestaurantDto;
import com.foodit.core.catalog.dto.RestaurantMenuResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class CatalogService {

    private final RestaurantRepository restaurantRepository;
    private final MenuItemRepository menuItemRepository;

    public CatalogService(RestaurantRepository restaurantRepository, MenuItemRepository menuItemRepository) {
        this.restaurantRepository = restaurantRepository;
        this.menuItemRepository = menuItemRepository;
    }

    public Page<RestaurantDto> listRestaurants(String search, String cuisine, Pageable pageable) {
        String normalizedSearch = search == null ? "" : search.trim();
        String normalizedCuisine = cuisine == null ? "" : cuisine.trim();
        return restaurantRepository.search(normalizedSearch, normalizedCuisine, pageable)
                .map(this::toDto);
    }

    public RestaurantMenuResponse getRestaurantMenu(UUID restaurantId) {
        Restaurant restaurant = restaurantRepository.findById(restaurantId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Restaurant not found"));

        List<MenuItem> items = menuItemRepository.findByRestaurantIdOrderByCategoryAscNameAsc(restaurantId);
        Map<String, List<MenuItemDto>> grouped = items.stream()
                .map(this::toMenuItemDto)
                .collect(Collectors.groupingBy(
                        MenuItemDto::category,
                        LinkedHashMap::new,
                        Collectors.toList()
                ));

        List<MenuCategoryDto> categories = grouped.entrySet().stream()
                .map(entry -> new MenuCategoryDto(entry.getKey(), entry.getValue()))
                .toList();

        return new RestaurantMenuResponse(toDto(restaurant), categories);
    }

    private RestaurantDto toDto(Restaurant r) {
        return new RestaurantDto(r.getId(), r.getName(), r.getCuisine(), r.getRating(), r.getImageUrl());
    }

    private MenuItemDto toMenuItemDto(MenuItem m) {
        return new MenuItemDto(m.getId(), m.getRestaurantId(), m.getName(), m.getCategory(), m.getPrice(), m.isAvailable());
    }
}
