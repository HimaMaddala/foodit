# AGENTS.md — Foodit (Three-Service Food Ordering Platform)

> Architectural rules, service boundaries, Kafka contract, and conventions for any developer or AI agent working on this repository. Keep in sync with `project planning/TASKS.md`.

## Services at a Glance

| Service | Port | Package | Database | Responsibilities | Kafka Role |
|---|---|---|---|---|---|
| `core-service` | `8080` | `com.foodit.core` | `core_db` | Auth & JWT, catalog (restaurants & menu items), internal price lookup (`/internal/menu-items/{id}`), restaurant read model (`restaurant_orders`), owner dashboard REST/SSE, menu toggles | Consumes `order.created`, `order.status-changed` (`core-read-model`) |
| `order-service` | `8081` | `com.foodit.order` | `order_db` | Cart, single-transaction checkout, mock payment, order state machine, customer SSE, owner status updates (`PATCH /api/restaurant/orders/{id}/status`), compensating refund listener | Produces `order.created`, `order.status-changed`, `payment.refund-requested`, `payment.refunded`; consumes `payment.refund-requested` (`payment-refunder`) |
| `notification-service` | `8082` | `com.foodit.notification` | `notification_db` | Console notification logging with idempotent dedupe | Consumes `order.created`, `order.status-changed`, `payment.refunded` (`notification-logger`) |

## Service Boundaries & Rules

1. **Strict DB Isolation:** One PostgreSQL 16 instance in Docker hosts `core_db`, `order_db`, and `notification_db`. Each service connects **only** to its own database and owns its own Flyway migrations.
2. **Auth & JWT:**
   - `core-service` issues JWTs signed with shared `JWT_SECRET` (env var).
   - Roles: `CUSTOMER`, `RESTAURANT_OWNER`. Owner tokens include a `restaurantId` claim.
   - Each service validates JWTs locally using `JWT_SECRET` without calling `core-service`.
3. **Internal API:**
   - `order-service` calls `core-service` `GET /internal/menu-items/{id}` synchronously via `RestClient` with a **2-second timeout** when adding items to cart, storing a price snapshot. If `core-service` is down, `order-service` returns `503`.
   - `/internal/**` is protected by `X-Internal-Token` (`INTERNAL_TOKEN` env var) and is **never** exposed through the Angular proxy.
4. **Order State Machine (`order-service`):**
   - `PENDING_PAYMENT → PLACED → ACCEPTED | REJECTED`
   - `ACCEPTED → PREPARING → READY → DELIVERED`
   - Manual transitions only. Rejection is allowed from `PLACED` only.
   - Invalid transitions return `409 Conflict` and save/publish nothing. Wrong owner `restaurantId` returns `403 Forbidden`.
5. **Transactional Publishing:**
   - `order.created` (after mock payment) and `order.status-changed` are published **after DB commit** (`@TransactionalEventListener(phase = AFTER_COMMIT)`).
   - Producer settings: `enable.idempotence=true`, `acks=all`, keyed by `orderId`.
6. **SSE & Frontend:**
   - Customer tracking SSE (`GET /api/orders/{id}/stream`) comes from `order-service`.
   - Owner dashboard loads initial state via `GET /api/restaurant/orders` and receives live updates via `GET /api/restaurant/orders/stream` from `core-service` (and reloads on reconnect).
   - Angular uses a `fetch` + `ReadableStream` SSE helper so `Authorization: Bearer <token>` stays in headers, never in URL query strings.
   - Angular dev proxy (`proxy.conf.json`) routes `/api/cart/**`, `/api/orders/**`, and `PATCH /api/restaurant/orders/*/status` to `localhost:8081`, and all other `/api/**` to `localhost:8080`.

## Kafka Contract

| Topic | Producer | Consumer Group(s) | Key |
|---|---|---|---|
| `order.created` | `order-service` | `core-read-model`, `notification-logger` | `orderId` |
| `order.status-changed` | `order-service` | `core-read-model`, `notification-logger` | `orderId` |
| `payment.refund-requested` | `order-service` | `payment-refunder` | `orderId` |
| `payment.refunded` | `order-service` | `notification-logger` | `orderId` |
| `<topic>.DLT` | Spring `DeadLetterPublishingRecoverer` | None (inspect in Kafka UI at `:9000`) | `orderId` |

### Event Envelope

All events include: `eventId` (UUID), `eventType`, `occurredAt` (ISO-8601 UTC), `orderId` (UUID), `version` (per-order integer starting at 1).

- **`order.created`**: adds `customerId`, `restaurantId`, `totalAmount`, `items` (`[{ menuItemId, name, price, quantity }]`).
- **`order.status-changed`**: adds `restaurantId`, `previousStatus`, `newStatus`. (`restaurantId` enables placeholder rows when status events arrive before `order.created`.)
- **Consumer Reliability:** Every consumer checks `processed_events` by `eventId` and skips duplicates. Read model applies status updates only if `incoming.version > stored.version`. All consumers use `DefaultErrorHandler` with **3 retries** then `<topic>.DLT`.

## Tech Stack & Conventions

- **Backend:** Java 21, Spring Boot 3.x, Maven, Flyway, PostgreSQL 16, Apache Kafka (KRaft, 3 partitions default).
- **Frontend:** Angular 17+, Tailwind CSS.
- **Formatting & Code Style:** Small single-purpose classes, constructor injection, DTO records for API/event payloads, no secrets hardcoded in committed configs (use env vars with safe local defaults).
