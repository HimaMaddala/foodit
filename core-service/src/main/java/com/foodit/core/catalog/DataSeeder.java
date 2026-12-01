package com.foodit.core.catalog;

import com.foodit.core.auth.Role;
import com.foodit.core.auth.User;
import com.foodit.core.auth.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Component
public class DataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final RestaurantRepository restaurantRepository;
    private final MenuItemRepository menuItemRepository;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(
            UserRepository userRepository,
            RestaurantRepository restaurantRepository,
            MenuItemRepository menuItemRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.userRepository = userRepository;
        this.restaurantRepository = restaurantRepository;
        this.menuItemRepository = menuItemRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (restaurantRepository.count() > 0) {
            return;
        }

        String demoPass = passwordEncoder.encode("password123");

        if (!userRepository.existsByEmailIgnoreCase("customer@foodit.dev")) {
            userRepository.save(new User(
                    UUID.randomUUID(),
                    "Demo Customer",
                    "customer@foodit.dev",
                    demoPass,
                    Role.CUSTOMER,
                    null
            ));
        }

        seedRestaurant(
                "Spice Route Kitchen",
                "Indian",
                new BigDecimal("4.7"),
                "https://placehold.co/600x400/ea580c/white?text=Spice+Route+Kitchen",
                "owner1@foodit.dev",
                "Aarav Sharma",
                demoPass,
                List.of(
                        item("Paneer Tikka", "Starters", "220.00"),
                        item("Crispy Samosa (2 pcs)", "Starters", "90.00"),
                        item("Chicken 65", "Starters", "240.00"),
                        item("Chicken Biryani", "Mains", "280.00"),
                        item("Butter Chicken", "Mains", "320.00"),
                        item("Dal Makhani", "Mains", "240.00"),
                        item("Garlic Naan", "Breads", "60.00"),
                        item("Mango Lassi", "Beverages", "110.00"),
                        item("Gulab Jamun", "Desserts", "95.00")
                )
        );

        seedRestaurant(
                "Bella Napoli Trattoria",
                "Italian",
                new BigDecimal("4.6"),
                "https://placehold.co/600x400/dc2626/white?text=Bella+Napoli",
                "owner2@foodit.dev",
                "Marco Rossi",
                demoPass,
                List.of(
                        item("Garlic Bread Supreme", "Starters", "160.00"),
                        item("Bruschetta Pomodoro", "Starters", "180.00"),
                        item("Margherita Pizza", "Mains", "340.00"),
                        item("Pepperoni Diavola", "Mains", "420.00"),
                        item("Penne Arrabbiata", "Mains", "310.00"),
                        item("Fettuccine Alfredo", "Mains", "350.00"),
                        item("Tiramisu", "Desserts", "210.00"),
                        item("Sparkling Lemonade", "Beverages", "120.00")
                )
        );

        seedRestaurant(
                "Wok & Roll Express",
                "Asian",
                new BigDecimal("4.5"),
                "https://placehold.co/600x400/0d9488/white?text=Wok+%26+Roll",
                "owner3@foodit.dev",
                "Mei Lin",
                demoPass,
                List.of(
                        item("Crispy Spring Rolls", "Starters", "150.00"),
                        item("Steamed Chicken Dumplings", "Starters", "210.00"),
                        item("Chilli Paneer Dry", "Starters", "230.00"),
                        item("Hakka Noodles", "Mains", "240.00"),
                        item("Schezwan Fried Rice", "Mains", "250.00"),
                        item("Kung Pao Chicken", "Mains", "330.00"),
                        item("Thai Green Curry", "Mains", "360.00"),
                        item("Iced Peach Tea", "Beverages", "110.00")
                )
        );
    }

    private void seedRestaurant(
            String name,
            String cuisine,
            BigDecimal rating,
            String imageUrl,
            String ownerEmail,
            String ownerName,
            String encodedPassword,
            List<SeedMenuItem> items
    ) {
        UUID restaurantId = UUID.randomUUID();
        UUID ownerId = UUID.randomUUID();

        User owner = new User(ownerId, ownerName, ownerEmail, encodedPassword, Role.RESTAURANT_OWNER, restaurantId);
        userRepository.save(owner);

        Restaurant restaurant = new Restaurant(restaurantId, name, cuisine, rating, ownerId, imageUrl);
        restaurantRepository.save(restaurant);

        List<MenuItem> menuItems = items.stream()
                .map(i -> new MenuItem(UUID.randomUUID(), restaurantId, i.name(), i.category(), new BigDecimal(i.price()), true))
                .toList();
        menuItemRepository.saveAll(menuItems);
    }

    private SeedMenuItem item(String name, String category, String price) {
        return new SeedMenuItem(name, category, price);
    }

    private record SeedMenuItem(String name, String category, String price) {
    }
}
