package com.foodit.core.catalog;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.UUID;

public interface RestaurantRepository extends JpaRepository<Restaurant, UUID> {

    @Query("""
            SELECT r FROM Restaurant r
            WHERE (:search = '' OR LOWER(r.name) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(r.cuisine) LIKE LOWER(CONCAT('%', :search, '%')))
              AND (:cuisine = '' OR LOWER(r.cuisine) = LOWER(:cuisine))
            ORDER BY r.rating DESC, r.name ASC
            """)
    Page<Restaurant> search(
            @Param("search") String search,
            @Param("cuisine") String cuisine,
            Pageable pageable
    );
}
