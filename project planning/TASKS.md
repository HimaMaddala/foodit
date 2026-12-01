# TASKS.md: Food Ordering Portfolio Project (Three-Service Design)

> Single source of truth for progress. The developer and any AI agent read this file first, pick the next open task, and update its status when done.

## How to Use This File

1. Find **Current Focus** and work on the first `[ ]` task in the current phase.
2. Complete the task, check its acceptance criteria, then change `[ ]` to `[x]`.
3. Add a one-line entry to the **Progress Log** with the date and what changed.
4. Don't start a later phase until the current phase is fully checked off.
5. If something blocks you, add it to **Blockers** and move to an independent task.
6. If a decision changes, record it in the **Decision Log** first.
7. Follow `AGENTS.md` for architecture, naming, and conventions.

**Status legend:** `[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked

## Current Focus

> **Next task:** `P5-01`

## Services at a Glance

| Service | Port | Owns (database) | Responsibilities | Kafka role |
|---|---|---|---|---|
| **core-service** | 8080 | `core_db`: users, restaurants, menu_items, restaurant_orders (read model), processed_events | Auth, catalog, restaurant dashboard data and SSE, owner menu toggles, internal price lookup | Consumes `order.created`, `order.status-changed` |
| **order-service** | 8081 | `order_db`: cart_items, orders, order_items, processed_events | Cart, checkout, mock payment, order state machine, customer SSE, owner status changes, refund step | Produces `order.created`, `order.status-changed`, `payment.refund-requested`, `payment.refunded` (consumes and produces the two payment topics) |
| **notification-service** | 8082 | `notification_db`: processed_events | Logs events to console | Consumes `order.created`, `order.status-changed`, `payment.refunded` |

## Project Structure (target)

```
food-ordering/
├── AGENTS.md
├── TASKS.md
├── docker-compose.yml        # postgres (creates core_db, order_db, notification_db), kafka, kafka-ui
├── core-service/             # Spring Boot, port 8080
│   └── src/main/java/com/example/food/core/
│       ├── auth/
│       ├── catalog/
│       ├── restaurant/       # read model, dashboard SSE, owner menu
│       ├── internal/         # price lookup for order-service
│       └── messaging/        # consumers, processed_events
├── order-service/            # Spring Boot, port 8081
│   └── src/main/java/com/example/food/order/
│       ├── cart/
│       ├── order/            # checkout, state machine, SSE, owner status endpoint
│       ├── payment/          # mock payment and refund listener
│       ├── catalog-client/   # RestClient to core internal API
│       └── messaging/        # producers, processed_events
├── notification-service/     # Spring Boot, port 8082
│   └── src/main/java/com/example/food/notification/
├── frontend/                 # Angular app with Tailwind, dev proxy to 8080 and 8081
│   └── src/app/
│       ├── customer/
│       └── restaurant/
└── tools/
    └── load-test/            # script that publishes N events for the benchmark
```

## Fixed Decisions (do not change without logging)

| Item | Value |
|---|---|
| Backend | Java 21, Spring Boot 3.x, Maven, three services |
| Package | `com.foodit` (`.core`, `.order`, `.notification` sub-packages) |
| Frontend | Angular 17+, Tailwind CSS |
| Database | One PostgreSQL 16 instance in Docker with three databases: `core_db`, `order_db`, `notification_db`. Each service uses only its own database. |
| Schema | Flyway migrations per service |
| Messaging | Kafka in KRaft mode, official `apache/kafka` image, 3 partitions per topic |
| Auth | JWT signed with one shared secret (env var `JWT_SECRET`). Roles `CUSTOMER` and `RESTAURANT_OWNER`. Owner tokens include a `restaurantId` claim. Core-service issues tokens. |
| Event key | `orderId` on every order and payment event |
| Event envelope | `eventId`, `eventType`, `occurredAt`, `orderId`, `version` (per-order sequence number, starts at 1) |
| Order lifecycle | `PENDING_PAYMENT → PLACED → ACCEPTED|REJECTED`, `ACCEPTED → PREPARING → READY → DELIVERED`. Manual only. |
| Rejection | Allowed from `PLACED` only |
| Payment | Mock, always succeeds. Refund on rejection is a mock that always succeeds. |
| Cart | Lives in order-service. Checkout saves order and clears cart in one local transaction. |
| Price source | Order-service calls core-service `GET /internal/menu-items/{id}` when adding to cart, and stores the price snapshot. Internal endpoint is not exposed through the Angular proxy. |
| `order.created` timing | Published after mock payment, after the DB commit (`AFTER_COMMIT`) |
| Restaurant dashboard | Reads core-service read model. Loads the board with `GET /api/restaurant/orders`, then applies live changes from SSE. Reloads the list after any reconnect. |
| SSE authentication | Angular uses a `fetch` + `ReadableStream` helper so the `Authorization` header is sent. JWTs never go in query strings. |
| Customer tracking | Order-service pushes SSE directly |
| Consumer idempotency | Each consumer stores `eventId` in `processed_events` and skips duplicates |
| Out-of-order events | Read model applies a status event only if its `version` is higher than the stored version. Status events that arrive before `order.created` create a placeholder row. |
| Retries and DLT | 3 retries, then `<topic>.DLT`. Applies to all consumers. |
| Compensation | Rejected order publishes `payment.refund-requested`. Order-service's payment listener refunds (mock) and publishes `payment.refunded`. |
| Notifications | Notification-service logs to console |
| Images | Placeholders only |
| AI feature | Optional, behind a feature flag, last priority |
| Timeline | 4 weeks |

## Kafka Contract

| Topic | Producer | Consumers (consumer group) | Key |
|---|---|---|---|
| `order.created` | order-service | core-service (`core-read-model`), notification-service (`notification-logger`) | `orderId` |
| `order.status-changed` | order-service | core-service (`core-read-model`), notification-service (`notification-logger`) | `orderId` |
| `payment.refund-requested` | order-service | order-service (`payment-refunder`) | `orderId` |
| `payment.refunded` | order-service | notification-service (`notification-logger`) | `orderId` |
| `<topic>.DLT` (one per topic above) | Spring retry recoverer | none (inspect in Kafka UI) | `orderId` |

**Envelope example (`order.created`):**
```json
{
  "eventId": "uuid",
  "eventType": "ORDER_CREATED",
  "occurredAt": "2026-01-10T10:15:30Z",
  "orderId": "uuid",
  "version": 1,
  "customerId": "uuid",
  "restaurantId": "uuid",
  "totalAmount": 450.00,
  "items": [{ "menuItemId": "uuid", "name": "Chicken Biryani", "price": 280.00, "quantity": 2 }]
}
```

**`order.status-changed`:** same envelope with `eventType: ORDER_STATUS_CHANGED`, `restaurantId`, `previousStatus`, `newStatus`, and `version` incremented by 1 on each change. `restaurantId` is included so a placeholder row created from a status event can still be filtered for the right owner.

---

## Phase 0: Setup (Week 1, Day 1 to 2)

- [x] **P0-01** Create Git repo `food-ordering` with `core-service/`, `order-service/`, `notification-service/`, `frontend/`, `tools/`, and `.gitignore`. *(Local repo initialized on `main`; push to GitHub when remote is created.)*
  - *Done when:* repo exists locally and on GitHub with an initial commit.
- [x] **P0-02** Add `AGENTS.md` with the services table, Kafka contract, envelope, and Fixed Decisions.
  - *Done when:* the agent can summarize the service boundaries back correctly.
- [x] **P0-03** Write `docker-compose.yml`: `postgres` (16, init script creates `core_db`, `order_db`, `notification_db`), `kafka` (`apache/kafka`, KRaft, 3 partitions default), `kafka-ui`.
  - *Done when:* `docker compose up -d` starts all three, Kafka UI shows the cluster at `localhost:9000` (8080 is used by core-service), and all three databases exist.
- [x] **P0-04** Generate three Spring Boot projects: `core-service`, `order-service`, `notification-service`. Dependencies: Spring Web, Spring Data JPA, Spring Security, Spring for Apache Kafka, PostgreSQL Driver, Validation, Flyway. Set ports 8080, 8081, 8082.
  - *Done when:* all three start and connect to their own database and to Kafka.
- [x] **P0-05** Add `GET /api/health` to each service returning `{"status":"UP"}`.
  - *Done when:* curl on each port returns the JSON.
- [x] **P0-06** Generate Angular app in `frontend/` with Tailwind CSS and routing.
  - *Done when:* `ng serve` shows the default page with Tailwind classes working.
- [x] **P0-07** Angular dev proxy (`proxy.conf.json`), with these rules in order:
  - `/api/cart/**` and `/api/orders/**` go to `localhost:8081`
  - `/api/restaurant/orders/*/status` (PATCH) goes to `localhost:8081`
  - all other `/api/**` go to `localhost:8080`, including `/api/restaurant/orders` (GET) and `/api/restaurant/orders/stream`

  - *Done when:* frontend calls `/api/health` on both services, a status PATCH reaches order-service, and the owner stream reaches core-service.

## Phase 1: Auth and Catalog in core-service (Week 1, Day 3 to 7)

**Backend (core-service)**
- [x] **P1-01** Flyway V1: `users` table (id, name, email, password_hash, role, restaurant_id nullable).
- [x] **P1-02** `POST /api/auth/register` with role selection. BCrypt hashing.
  - *Done when:* new user saved and password not stored in plain text.
- [x] **P1-03** `POST /api/auth/login` returns JWT with `sub`, `role`, `restaurantId` (owners only), `exp`. Signed with `JWT_SECRET`.
- [x] **P1-04** JWT filter and security config. Protect `/api/**` except auth and health.
  - *Done when:* no token gets 401; valid token passes.
- [x] **P1-05** Flyway V2: `restaurants` (id, name, cuisine, rating, owner_id unique, image_url) and `menu_items` (id, restaurant_id, name, category, price, available).
- [x] **P1-06** Seed data: 3 restaurants, 8 to 10 menu items each, placeholder images, one owner per restaurant. Load only if tables are empty.
- [x] **P1-07** `GET /api/restaurants?search=&cuisine=` with paging.
- [x] **P1-08** `GET /api/restaurants/{id}/menu` grouped by category.
- [x] **P1-09** `GET /internal/menu-items/{id}` returns id, restaurantId, name, price, available. Not routed through the Angular proxy. Protected by an `X-Internal-Token` header from env var `INTERNAL_TOKEN`.
  - *Done when:* call without the header gets 401; with the header returns the item.

**Frontend**
- [x] **P1-10** Login and register pages with Tailwind forms. JWT in memory and localStorage.
- [x] **P1-11** HTTP interceptor attaches JWT.
- [x] **P1-12** Auth guard and role-based redirect (customers to `/`, owners to `/restaurant`).
- [x] **P1-13** Customer home: search bar, cuisine chips, restaurant cards (placeholder images).
- [x] **P1-14** Restaurant menu page: items grouped by category with "Add" buttons.

## Phase 2: Cart and Order Placement in order-service (Week 2, Day 1 to 4)

**Backend (order-service)**
- [x] **P2-01** Flyway V1 in `order_db`: `cart_items` (id, user_id, restaurant_id, menu_item_id, name, price, quantity). Endpoints: `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/{id}`, `DELETE /api/cart/items/{id}`.
  - *Done when:* adding the same item twice increases quantity.
- [x] **P2-02** `POST /api/cart/items` calls core `GET /internal/menu-items/{id}` via `RestClient` with a 2-second timeout. Store the price snapshot. If core is down, return 503 with a clear message.
  - *Done when:* stopping core-service makes add-to-cart return 503, and nothing is saved.
- [x] **P2-03** Flyway V2: `orders` (id, customer_id, restaurant_id, status, payment_status, total_amount, version, created_at) and `order_items` (order_id, menu_item_id, name, price, quantity).
- [x] **P2-04** `POST /api/orders` checkout: validate one restaurant, save order as `PENDING_PAYMENT`, copy items, clear cart. All in one local transaction.
- [x] **P2-05** `POST /api/orders/{id}/pay` (mock): set `payment_status` to `PAID`, status to `PLACED`, version to 2. Save.
- [x] **P2-06** Publish `order.created` after the commit, using `@TransactionalEventListener(phase = AFTER_COMMIT)`, keyed by `orderId`. Producer config: `enable.idempotence=true`, `acks=all`.
  - *Done when:* the message appears in Kafka UI with the right payload, and a forced rollback publishes nothing.
- [x] **P2-07** `GET /api/orders` (customer's own) and `GET /api/orders/{id}`.

**Frontend**
- [x] **P2-08** Cart drawer (desktop) and sticky bottom bar (mobile) with add, remove, quantity change.
- [x] **P2-09** Checkout page: address field, mock pay button, order summary.
- [x] **P2-10** Order history page with status badges.

## Phase 3: Kafka Workflow (Week 2, Day 5 to Week 3, Day 4)

**order-service**
- [x] **P3-01** Order state machine in one class. Transitions: `PENDING_PAYMENT→PLACED`, `PLACED→ACCEPTED|REJECTED`, `ACCEPTED→PREPARING`, `PREPARING→READY`, `READY→DELIVERED`.
  - *Done when:* an invalid transition throws an error and nothing is saved or published.
- [x] **P3-02** `PATCH /api/restaurant/orders/{id}/status` for owners. Checks the `restaurantId` claim matches the order. Uses the state machine, increments `version`, saves, then publishes `order.status-changed` after commit.
  - *Done when:* a status change from another restaurant's owner gets 403.
- [x] **P3-03** `GET /api/orders/{id}/stream` (customer SSE). Pushes each status change for that order.
  - *Done when:* changing status in the restaurant UI updates the customer's tracking page without refresh.
- [x] **P3-04** Compensation: when status becomes `REJECTED`, publish `payment.refund-requested`. A listener in order-service refunds (mock), sets `payment_status` to `REFUNDED`, and publishes `payment.refunded`.
  - *Done when:* a rejected order shows `REFUNDED` in the DB and both events appear in Kafka UI.

**core-service**
- [x] **P3-05** Consumers for `order.created` and `order.status-changed` (group `core-read-model`). Upsert into `restaurant_orders` (Flyway V3: order_id, restaurant_id, status, version, total_amount, items JSON, updated_at). Apply a status event only if its `version` is higher than the stored version. If a status event arrives first, insert a placeholder row with `restaurant_id` from the event, and fill in items when `order.created` arrives.
  - *Done when:* a status event sent before `order.created` does not fail, and the final row is correct.
- [x] **P3-06** `processed_events` table (Flyway). Each consumer checks `eventId` and skips duplicates. Applies to core and notification.
  - *Done when:* the same event published twice produces one row, and the second is logged as skipped.
- [x] **P3-07** `GET /api/restaurant/orders/stream` (owner SSE). Pushes read-model changes filtered by the owner's `restaurantId` claim.
  - *Done when:* a new paid order appears on an open dashboard without refresh.
- [x] **P3-12** `GET /api/restaurant/orders` on core-service. Returns the owner's existing orders from the read model, grouped or filterable by status. Used to load the board on open.
  - *Done when:* opening `/restaurant` shows orders that were placed before the page was opened.

**notification-service**
- [x] **P3-08** Consumers for `order.created`, `order.status-changed`, `payment.refunded` (group `notification-logger`). Log one line each, with `processed_events` dedupe.
  - *Done when:* one order produces the expected log lines in the right sequence.

**Cross-cutting (all consumers)**
- [x] **P3-09** Error handling: `DefaultErrorHandler` with 3 retries, then `DeadLetterPublishingRecoverer` to `<topic>.DLT`. Applies to core, notification, and the refund listener.
  - *Done when:* a forced failure produces 3 retries and one message in the `.DLT` topic in Kafka UI.
- [x] **P3-10** Verify key-based ordering: all events for one order use the same partition (check partition number in Kafka UI).

**Frontend**
- [x] **P3-11** Order tracking page: horizontal stepper (PLACED → DELIVERED) from SSE. "Rejected" and "Refunded" shown as separate states.
- [x] **P3-13** Angular SSE helper: a small service that uses `fetch` + `ReadableStream` to read `text/event-stream` with the `Authorization` header. Reconnects with backoff. Used by P3-11 and P4-04.
  - *Done when:* the tracking page receives updates with the JWT in the header, and the token does not appear in any URL.

## Phase 4: Restaurant Dashboard (Week 3, Day 5 to Week 4, Day 1)

- [x] **P4-01** Owner login redirects to `/restaurant`.
- [x] **P4-02** Kanban board with 4 columns: New (PLACED), Preparing (ACCEPTED, PREPARING), Ready (READY), Completed (DELIVERED, REJECTED).
- [x] **P4-03** Order cards show items, total, time. Buttons: Accept, Reject (only from PLACED), Start Preparing, Mark Ready, Delivered. Only valid actions appear. Actions call order-service.
- [x] **P4-04** Board updates from core-service SSE (P3-07), no polling. Loads initial list via `GET /api/restaurant/orders` (P3-12) and reloads on SSE reconnect.
  - *Done when:* a card moved in another browser tab updates here, and a dropped connection recovers without a page refresh.
- [x] **P4-05** Owner toggles menu item availability: `PATCH /api/restaurant/menu-items/{id}` on core-service.

## Phase 5: Polish and Reliability Demos (Week 4, Day 2 to 5)

- [ ] **P5-01** Mobile check: home, menu, cart, checkout, tracking on a phone-sized viewport.
- [ ] **P5-02** Empty states and error toasts for failed API calls (including the 503 when core is down).
- [ ] **P5-03** Seed demo customer and demo owner accounts. Document credentials in README.
- [ ] **P5-04** **Demo: idempotency.** Script that publishes the same `order.created` event twice. Show one row in `restaurant_orders` and a "skipped duplicate" log line.
  - *Done when:* the script and the expected output are saved in `tools/demos/idempotency.md`.
- [ ] **P5-05** **Demo: out-of-order.** Script that publishes `order.status-changed` (version 3) before `order.created` (version 1), and an older version 2 after version 3. Show the final row has version 3 and no error.
  - *Done when:* output saved in `tools/demos/out-of-order.md`.
- [ ] **P5-06** **Benchmark.** `tools/load-test/` publishes 10,000 `order.status-changed` events across 3 partitions and records throughput and consumer lag. Results go in the README.
  - *Done when:* README shows a measured number, for example "processed 10k events in X s, max lag Y".
- [ ] **P5-07** README: summary, architecture diagram (Mermaid), service table, tech stack, `docker compose up` steps, Kafka UI screenshot, benchmark result.
- [ ] **P5-08** Record a 2 to 3 minute demo: place order, accept in dashboard, show events in Kafka UI, show the rejection refund.
- [ ] **P5-09** *(Optional, last)* AI feature: "What should I order?" endpoint on core-service that sends the menu to an LLM and returns 3 suggestions. Behind a feature flag.
- [ ] **P5-10** Pin the repo on GitHub and add to resume and LinkedIn.

**Cut order if behind schedule:**
1. P5-09 (AI feature)
2. P4-04 and P3-03 and P3-07 (SSE), replaced with a 5-second poll
3. P3-04 (refund). Keep REJECTED without the refund step, and remove the refund topics.
4. Keep P5-04, P5-05, and P5-06. They are cheap and they are the interview proof.

---

## Progress Log

| Date | Task | Note |
|---|---|---|
| 2026-12-01 | P0-01 to P0-07 | Completed Phase 0 setup: Git repo, AGENTS.md, docker-compose (Postgres 16 + Kafka KRaft + Kafka UI :9000), 3 Spring Boot 3.4.3 services (`com.foodit`), Angular + Tailwind frontend, and proxy verified live. |
| 2026-12-01 | P1-01 to P1-14 | Completed Phase 1: Flyway V1/V2, JWT auth, catalog & seeder (3 restaurants + owners + demo customer), `/internal/menu-items/{id}` with `X-Internal-Token`, and Angular login/register/home/menu pages. |
| 2026-12-01 | P2-01 to P2-10 | Completed Phase 2: `order_db` Flyway V1/V2, `CoreCatalogClient` (2s timeout + 503 fallback), cart, single-restaurant checkout, mock payment, `AFTER_COMMIT` `order.created` Kafka producer, and Angular cart/checkout/order history. |
| 2026-12-01 | P3-01 to P3-13 | Completed Phase 3: `OrderStateMachine`, owner status PATCH, customer & owner SSE, compensating refund saga, `core-read-model` + `notification-logger` with `processed_events` dedupe, 3-retry + `.DLT`, and Angular `fetch` SSE + live tracking stepper. |
| 2026-12-01 | P4-01 to P4-05 | Completed Phase 4: owner menu toggle API (`GET`/`PATCH /api/restaurant/menu-items`), Angular 4-column Kanban board with live SSE updates + reconnect reload, and menu availability tab. |

## Decision Log

| Date | Decision | Reason |
|---|---|---|
| | Spring Boot chosen over NestJS and FastAPI | Developer's strongest stack; mature Kafka support |
| | Tailwind CSS chosen over Angular Material | Developer's preference |
| | Rules file named `AGENTS.md` | Tool-neutral; read by Antigravity and other agents |
| | PostgreSQL in Docker; three databases in one instance | Service isolation without three containers |
| | Supabase optional later | If used, map each service to its own schema via its own datasource URL |
| | Flyway for schema | Standard in Spring; per-service migrations |
| | Three services (core, order, notification) | Shows decoupling; restaurant dashboard reads its own read model |
| | Cart moved to order-service | Checkout is one local transaction, no distributed transaction |
| | Sync call for menu price on add-to-cart | Price snapshot needs current catalog data; kept to one call |
| | Restaurant read model in core-service, fed by events | Real service boundary and event-driven read model |
| | `notification.requested` removed | Notifications come from order and payment topics |
| | `order.created` published after mock payment, after commit | Restaurant never sees unpaid orders; avoids publishing rolled-back data |
| | Customer SSE from order-service; owner SSE from core-service | Each reads from the service that owns its data |
| | Per-order `version` in envelope | Makes out-of-order handling explicit |
| | Idempotent consumers via `processed_events` | At-least-once delivery is the real-world default |
| | Refund as compensating event | Shows choreography saga across events |
| | Shared JWT secret, owner `restaurantId` claim | Each service validates tokens without calling core |
| | Retry 3 times, then `.DLT` | Common interview talking point |
| | Outbox pattern deferred | Mitigated with after-commit publish and idempotent producer; add later if time allows |
| | `restaurantId` on `order.status-changed` | Placeholder rows can be filtered for the right owner |
| | Owner board loads via GET, then SSE | SSE sends only changes; the board needs current state on open |
| | Fetch-based SSE helper in Angular | `EventSource` cannot send an Authorization header; keeps JWT out of URLs |
| | Path-specific proxy rules | Status PATCH and owner stream sit under `/api/restaurant/` on different services |
| | `apache/kafka` image | Official image |
| | Package `com.example.food` | Placeholder until developer sets a real name |

## Blockers

| Task | Issue | Status |
|---|---|---|
| | | |
