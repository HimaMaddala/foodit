package com.foodit.core.restaurant;

import com.foodit.core.auth.AuthenticatedUser;
import com.foodit.core.auth.Role;
import com.foodit.core.catalog.MenuItem;
import com.foodit.core.catalog.MenuItemRepository;
import com.foodit.core.catalog.dto.MenuItemDto;
import com.foodit.core.restaurant.dto.UpdateMenuAvailabilityRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/restaurant/menu-items")
public class RestaurantMenuController {

    private final MenuItemRepository menuItemRepository;

    public RestaurantMenuController(MenuItemRepository menuItemRepository) {
        this.menuItemRepository = menuItemRepository;
    }

    @GetMapping
    public List<MenuItemDto> listMenuItems(@AuthenticationPrincipal AuthenticatedUser user) {
        UUID restaurantId = requireOwnerRestaurant(user);
        return menuItemRepository.findByRestaurantIdOrderByCategoryAscNameAsc(restaurantId).stream()
                .map(this::toDto)
                .toList();
    }

    @PatchMapping("/{id}")
    @Transactional
    public MenuItemDto toggleAvailability(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable UUID id,
            @RequestBody(required = false) UpdateMenuAvailabilityRequest request
    ) {
        UUID restaurantId = requireOwnerRestaurant(user);
        MenuItem item = menuItemRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Menu item not found"));

        if (!item.getRestaurantId().equals(restaurantId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Menu item belongs to another restaurant");
        }

        boolean nextAvailable = request != null ? request.available() : !item.isAvailable();
        item.setAvailable(nextAvailable);
        MenuItem saved = menuItemRepository.save(item);
        return toDto(saved);
    }

    private UUID requireOwnerRestaurant(AuthenticatedUser user) {
        if (user == null || user.role() != Role.RESTAURANT_OWNER || user.restaurantId() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Restaurant owner access required");
        }
        return user.restaurantId();
    }

    private MenuItemDto toDto(MenuItem m) {
        return new MenuItemDto(m.getId(), m.getRestaurantId(), m.getName(), m.getCategory(), m.getPrice(), m.isAvailable());
    }
}
