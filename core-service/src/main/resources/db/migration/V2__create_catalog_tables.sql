CREATE TABLE restaurants (
    id UUID PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    cuisine VARCHAR(80) NOT NULL,
    rating NUMERIC(2, 1) NOT NULL DEFAULT 4.5,
    owner_id UUID NOT NULL UNIQUE REFERENCES users(id),
    image_url VARCHAR(500) NOT NULL
);

CREATE TABLE menu_items (
    id UUID PRIMARY KEY,
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(80) NOT NULL,
    price NUMERIC(10, 2) NOT NULL,
    available BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX idx_menu_items_restaurant ON menu_items (restaurant_id);
CREATE INDEX idx_restaurants_cuisine ON restaurants (cuisine);
