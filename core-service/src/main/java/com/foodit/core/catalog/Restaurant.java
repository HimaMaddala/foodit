package com.foodit.core.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "restaurants")
public class Restaurant {

    @Id
    private UUID id;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(nullable = false, length = 80)
    private String cuisine;

    @Column(nullable = false, precision = 2, scale = 1)
    private BigDecimal rating;

    @Column(name = "owner_id", nullable = false, unique = true)
    private UUID ownerId;

    @Column(name = "image_url", nullable = false, length = 500)
    private String imageUrl;

    protected Restaurant() {
    }

    public Restaurant(UUID id, String name, String cuisine, BigDecimal rating, UUID ownerId, String imageUrl) {
        this.id = id;
        this.name = name;
        this.cuisine = cuisine;
        this.rating = rating;
        this.ownerId = ownerId;
        this.imageUrl = imageUrl;
    }

    public UUID getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getCuisine() {
        return cuisine;
    }

    public BigDecimal getRating() {
        return rating;
    }

    public UUID getOwnerId() {
        return ownerId;
    }

    public String getImageUrl() {
        return imageUrl;
    }
}
