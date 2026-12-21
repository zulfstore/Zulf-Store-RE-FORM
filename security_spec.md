# RE:FORM Men's Skincare — Firestore Security Specification

## Data Invariants
1. **Price & Total Integrity**: A pre-order cannot be created unless `productId` exists in `/products/{productId}`, `unitPricePkr` equals the product's canonical price, `sku` matches, `deliveryFeePkr` matches `/publicSettings/storefront` (0 when subtotal meets `freeDeliveryThresholdPkr`), `subtotalPkr == unitPricePkr * quantity`, and `totalPkr == subtotalPkr + deliveryFeePkr`.
2. **Initial Workflow State Lock**: Every public pre-order must start with `orderStatus == 'pending_confirmation'`, `paymentStatus == 'pending'`, `whatsappConfirmedByStaff == false`, and `termsAccepted == true`.
3. **Zero Public PII Exposure**: `/preorders/{preorderId}` denies all public `get`, `list`, `update`, and `delete` operations. Only verified admins (`email_verified == true` for bootstrapped owner email or presence in `/admins/{uid}`) may read or manage customer orders.
4. **Atomic Non-PII Status Mirror**: `/preorderRefs/{refId}` must match its parent `/preorders/{preorderId}` via `getAfter()` on creation, denies `list` enumeration, and contains zero PII.
5. **Temporal Integrity**: All `createdAt`, `updatedAt`, and `termsAcceptedAt` timestamps must match `request.time`. Immortal fields (`createdAt`, `reference`, `termsAcceptedAt`) cannot change on update.
6. **Verified Campaign Events**: `/campaignEvents/{eventId}` is append-only (`update`/`delete` denied) and must reference an existing `/qrCampaigns/{campaignId}`.
7. **Strict Key Allowlists**: Every `create` verifies `keys().hasAll(...) && keys().hasOnly(...)` and every string field enforces `.size()` limits to prevent shadow-field injection and resource exhaustion.

## Dirty Dozen Adversarial Payloads (Must All Return `PERMISSION_DENIED`)
1. Tampered price: `unitPricePkr: 1` on a product priced at `PKR 2450`.
2. Tampered total: `subtotalPkr: 4900, deliveryFeePkr: 0, totalPkr: 100`.
3. Forged payment verification: `paymentStatus: 'verified'` on public `create`.
4. Forged order confirmation: `orderStatus: 'confirmed'` on public `create`.
5. Forged staff WhatsApp flag: `whatsappConfirmedByStaff: true` on public `create`.
6. Unaccepted terms: `termsAccepted: false` on public `create`.
7. Shadow field injection: extra key `isAdmin: true` or `discountPercent: 99`.
8. Invalid phone format: `phone: '12345'` (not matching `^\+923[0-9]{9}$`).
9. Public PII read / list: unauthenticated `getDocs(collection(db, 'preorders'))`.
10. Unverified admin email spoof: `request.auth.token.email == 'zulfstore4@gmail.com'` with `email_verified: false`.
11. Orphan status mirror: writing `/preorderRefs/RFM-261220-ABCDEF` without creating the matching `/preorders/{preorderId}` in the same atomic batch.
12. Fake campaign event: creating `/campaignEvents/{id}` with a non-existent `campaignId` or oversized `preorderRef` string.
