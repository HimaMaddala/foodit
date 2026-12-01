package com.foodit.core.catalog;

import com.foodit.core.catalog.dto.RestaurantDto;
import com.foodit.core.catalog.dto.RestaurantMenuResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/restaurants")
public class RestaurantController {

    private final CatalogService catalogService;

    public RestaurantController(CatalogService catalogService) {
        this.catalogService = catalogService;
    }

    @GetMapping
    public Page<RestaurantDto> listRestaurants(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String cuisine,
            @PageableDefault(size = 12) Pageable pageable
    ) {
        return catalogService.listRestaurants(search, cuisine, pageable);
    }

    @GetMapping("/{id}/menu")
    public RestaurantMenuResponse getMenu(@PathVariable UUID id) {
        return catalogService.getRestaurantMenu(id);
    }
}
