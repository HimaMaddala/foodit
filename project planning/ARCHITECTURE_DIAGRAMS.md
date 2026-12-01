# Architecture Diagrams: Food Ordering (Three Services)

Paste each block into https://mermaid.live to render it. This file matches `TASKS.md`.

## Diagram 1: Component and Event Map

```mermaid
flowchart LR
    subgraph FE["Frontend (Angular + Tailwind)"]
        CUI["Customer UI"]
        RUI["Owner Dashboard"]
    end

    subgraph CORE["core-service :8080"]
        AUTH["auth + JWT"]
        CAT["catalog"]
        INT["internal price API"]
        RM["restaurant read model<br/>+ owner SSE"]
        CC["consumers<br/>(core-read-model)"]
    end

    subgraph ORDER["order-service :8081"]
        CART["cart"]
        ORD["checkout, state machine,<br/>mock payment, customer SSE"]
        REF["refund listener<br/>(payment-refunder)"]
        PROD["producers<br/>(after commit)"]
    end

    subgraph NOTIF["notification-service :8082"]
        NC["consumers<br/>(notification-logger)"]
        LOG["Console log"]
    end

    CDB[("core_db")]
    ODB[("order_db")]
    NDB[("notification_db")]
    K{{"Kafka (KRaft)<br/>keyed by orderId"}}
    DLT{{"*.DLT topics"}}
    KUI["Kafka UI :9000"]

    CUI -- "REST /api/auth, /api/restaurants" --> AUTH
    CUI -- "REST /api/cart, /api/orders" --> CART
    CUI -. "SSE /api/orders/{id}/stream" .-> ORD
    RUI -- "GET /api/restaurant/orders (initial load)" --> RM
    RUI -- "PATCH /api/restaurant/menu-items/{id}" --> RM
    RUI -- "PATCH /api/restaurant/orders/{id}/status" --> ORD
    RUI -. "SSE /api/restaurant/orders/stream" .-> RM

    CART -- "GET /internal/menu-items/{id}<br/>(sync, price snapshot)" --> INT
    CART --> ODB
    ORD --> ODB
    AUTH --> CDB
    CAT --> CDB
    RM --> CDB
    CC --> CDB
    NC --> NDB

    ORD -- "order.created, order.status-changed" --> PROD
    PROD --> K
    ORD -- "payment.refund-requested" --> K
    K -- "payment.refund-requested" --> REF
    REF -- "payment.refunded" --> K
    REF --> ODB

    K -- "order.created, order.status-changed" --> CC
    K -- "order.created, order.status-changed, payment.refunded" --> NC
    NC --> LOG

    K -. "failed after 3 retries" .-> DLT
    K -.-> KUI
    DLT -.-> KUI
```

## Diagram 2: End-to-End Order Sequence

```mermaid
sequenceDiagram
    autonumber
    actor C as Customer UI
    participant CORE as core-service
    participant ORD as order-service
    participant K as Kafka
    participant RM as core read model
    actor R as Owner Dashboard
    participant N as notification-service

    Note over C,ORD: Phase A: Build the cart
    C->>ORD: POST /api/cart/items (menuItemId, quantity)
    ORD->>CORE: GET /internal/menu-items/{id} (sync, 2s timeout)
    CORE-->>ORD: item with current price
    ORD->>ORD: Insert cart item, or increase quantity
    ORD-->>C: 200 updated cart

    Note over C,ORD: Phase B: Checkout
    C->>ORD: POST /api/orders (checkout)
    ORD->>ORD: One local transaction: check one restaurant, save order (PENDING_PAYMENT) with item snapshot, clear cart
    ORD-->>C: 201 order created

    Note over C,ORD: Phase C: Mock payment and order.created
    C->>ORD: POST /api/orders/{id}/pay
    ORD->>ORD: Commit: payment PAID, status PLACED, version 2
    ORD->>K: order.created (key=orderId, after commit)
    K-->>RM: order.created (group core-read-model)
    RM->>RM: Skip if eventId processed, else upsert row
    K-->>N: order.created (group notification-logger)
    N->>N: Log "New order received"
    RM-->>R: SSE new card on owner dashboard
    Note over R: New column shows the order

    Note over R,N: Phase D: Owner accepts or rejects
    R->>ORD: PATCH status to ACCEPTED or REJECTED
    ORD->>ORD: Check restaurantId claim, state machine validates transition
    alt Invalid transition or wrong owner
        ORD-->>R: 409 or 403, nothing saved or published
    else Valid transition
        ORD->>ORD: Commit new status, version + 1
        ORD->>K: order.status-changed (key=orderId, after commit)
        ORD-->>C: SSE push new status
        K-->>RM: order.status-changed
        RM->>RM: Apply only if version is higher, else ignore
        RM-->>R: SSE update card
        K-->>N: order.status-changed
        N->>N: Log "Order X is now ACCEPTED or REJECTED"
        alt Listener fails
            N->>N: Retry up to 3 times, then send to .DLT
        end
        opt Status is REJECTED
            ORD->>K: payment.refund-requested (key=orderId)
            K-->>ORD: payment.refund-requested (group payment-refunder)
            ORD->>ORD: Mock refund, set payment REFUNDED
            ORD->>K: payment.refunded (key=orderId)
            K-->>N: payment.refunded
            N->>N: Log "Refund issued for order X"
        end
    end

    Note over R,N: Phase E: Kitchen progress to delivery
    loop PREPARING, READY, then DELIVERED
        R->>ORD: PATCH next status
        ORD->>ORD: Validate, commit, version + 1
        ORD->>K: order.status-changed (key=orderId)
        ORD-->>C: SSE push new status
        K-->>RM: order.status-changed
        RM-->>R: SSE update card
        K-->>N: order.status-changed
        N->>N: Log status change
    end
```
