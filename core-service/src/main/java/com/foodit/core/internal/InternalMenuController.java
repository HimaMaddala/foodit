package com.foodit.core.internal;

import com.foodit.core.catalog.MenuItem;
import com.foodit.core.catalog.MenuItemRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@RestController
@RequestMapping("/internal/menu-items")
public class InternalMenuController {

    private final MenuItemRepository menuItemRepository;

    public InternalMenuController(MenuItemRepository menuItemRepository) {
        this.menuItemRepository = menuItemRepository;
    }

    @GetMapping("/{id}")
    public InternalMenuItemResponse getMenuItem(@PathVariable UUID id) {
        MenuItem item = menuItemRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Menu item not found"));

        return new InternalMenuItemResponse(
                item.getId(),
                item.getRestaurantId(),
                item.getName(),
                item.getPrice(),
                item.isAvailable()
        );
    }
}
