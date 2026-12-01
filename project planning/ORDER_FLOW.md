# Order Flow: Step by Step (Three Services)

Each step names its phase in `ARCHITECTURE_DIAGRAMS.md` (Diagram 2) and the related tasks in `TASKS.md`. Match by phase, since Mermaid auto-numbers messages.

## Phase A: Build the cart (Diagram 2, Phase A) · Tasks P2-01, P2-02, P2-08

1. The customer clicks **Add to cart**. *(Customer UI)*
2. The UI sends `POST /api/cart/items` to **order-service**.
3. Order-service calls **core-service** `GET /internal/menu-items/{id}` to get the current price. It waits up to 2 seconds.
4. If core is down, order-service returns `503` and saves nothing. Otherwise it saves the cart item with the price snapshot. If the item is already in the cart, the quantity goes up.
5. The UI refreshes the cart drawer.

## Phase B: Checkout (Diagram 2, Phase B) · Tasks P2-04, P2-09

6. The customer clicks **Checkout** and fills in the address. The UI sends `POST /api/orders` to order-service.
7. In one local database transaction, order-service checks that all cart items are from one restaurant, saves the order as `PENDING_PAYMENT` with item snapshots, and clears the cart.
8. Order-service returns `201` with the order ID.

## Phase C: Mock payment and `order.created` (Diagram 2, Phase C) · Tasks P2-05, P2-06, P3-05, P3-08

9. The customer clicks **Pay**. The UI sends `POST /api/orders/{id}/pay`.
10. Order-service commits the payment as `PAID` and the order as `PLACED`, with version 2.
11. **After the commit**, order-service publishes `order.created` to Kafka, keyed by `orderId`. If the commit rolls back, nothing is published.
12. Core-service's `core-read-model` consumer receives the event. If the `eventId` was already processed, it skips it. Otherwise it inserts the order into `restaurant_orders`.
13. Notification-service's consumer receives the same event and logs "New order received."
14. When the owner opens `/restaurant`, the dashboard first loads existing orders with `GET /api/restaurant/orders` from core-service. After that, new orders arrive over core-service's SSE stream, so the **New** column stays current. The dashboard never calls order-service for reads.

## Phase D: Owner accepts or rejects (Diagram 2, Phase D) · Tasks P3-01, P3-02, P3-03, P3-04, P3-05, P3-09

15. The owner clicks **Accept**, or **Reject** (allowed only from `PLACED`). The UI sends `PATCH /api/restaurant/orders/{id}/status` to order-service.
16. Order-service checks that the `restaurantId` claim in the token matches the order. If not, it returns `403`.
17. The state machine checks the transition. For example, `PLACED` can go to `ACCEPTED`, but not straight to `DELIVERED`.
18. **If invalid:** order-service returns `409`. Nothing is saved or published.
19. **If valid:** order-service commits the new status and increments `version`. After the commit, it publishes `order.status-changed` to Kafka.
20. Order-service pushes the new status to the customer's tracking page over SSE.
21. Core-service's read model applies the event only if its `version` is higher than the stored one. If a stale or duplicate event arrives, it's ignored.
22. The owner dashboard updates the card over core-service's SSE stream.
23. Notification-service logs "Order X is now ACCEPTED" or "REJECTED."
24. **If a listener fails:** Kafka retries up to 3 times, then sends the message to `<topic>.DLT`. The order status is not changed.

## Phase D (rejection only): Compensating refund · Tasks P3-04

25. When the status becomes `REJECTED`, order-service publishes `payment.refund-requested` to Kafka.
26. Its own refund listener receives it, runs the mock refund, and sets `payment_status` to `REFUNDED`.
27. The listener publishes `payment.refunded`. Notification-service logs "Refund issued for order X."

This is a saga by choreography: no central coordinator, and each step triggers the next through events.

## Phase E: Kitchen progress to delivery (Diagram 2, Phase E) · Tasks P3-02, P4-03

28. The owner clicks **Start Preparing**, then **Mark Ready**, then **Delivered**, one at a time.
29. For each click, steps 15 to 24 run: check owner, validate, commit with `version + 1`, publish, push SSE to the customer and the dashboard, and log.

## Phase F: Edge cases

30. **Rejected order:** steps 19 to 27 run with status `REJECTED`. The customer sees a "Rejected" state, then "Refunded". The dashboard moves the card to **Completed**.
31. **Invalid transition or wrong owner:** covered by steps 16 and 18. The UI only shows valid buttons (P4-03).
32. **Duplicate event:** covered by step 12. Consumers skip any `eventId` they have already processed. This is what makes at-least-once delivery safe.
33. **Out-of-order event:** covered by step 21. If a status event arrives before `order.created`, the read model creates a placeholder row using the event's `restaurantId`, so the owner's stream can still filter it. Items are filled in when the creation event arrives.
34. **Failed listener:** covered by steps 24 and 29. Three retries, then the DLT. Status is never changed by a failed consumer.

---

## Sync Check Against Diagram 2

| Order flow steps | Diagram 2 phase |
|---|---|
| 1 to 5 | Phase A |
| 6 to 8 | Phase B |
| 9 to 14 | Phase C |
| 15 to 24 | Phase D |
| 25 to 27 | Phase D, `opt` block (rejection only) |
| 28 to 29 | Phase E |
| 30 to 34 | Edge cases, mapped to the `alt` and `opt` blocks |
