# DK GFX Portfolio — Firestore Security Specification

## 1. Data Invariants
- All collections default to deny via `match /{document=**} { allow read, write: if false; }`.
- Admin privileges require `request.auth != null`, `request.auth.token.email_verified == true`, AND either the bootstrapped owner email (`77pky0398reco@gmail.com`) or existence in `/admins/{uid}`.
- Single-document IDs are validated via `isValidId(id)` (`<= 128` chars, `^[a-zA-Z0-9_\-]+$`).
- Public catalog collections (`/siteConfig/main`, `/portfolio`, `/services`, `/faqs`) contain zero PII and allow public reads, while all writes require `isAdmin()`.
- Client orders (`/orders`) contain PII (`full_name`, `contact`). Public callers may only `create` an order with `status == 'new'`, server-verified `createdAt == request.time`, `updatedAt == request.time`, and exact allowlisted keys. All `get`, `list`, `update`, and `delete` operations on `/orders` require `isAdmin()`.
- `/admins/{uid}` prevents self-promotion: only an existing `isAdmin()` may list, create, update, or delete admin records.
- Every timestamp uses server `request.time` on create/update, and `createdAt` is immutable on update.
- `stats` (size == 3) and `categories` (1..20) in `/siteConfig/main` are strictly bounded arrays.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: Signed-in user with `email: '77pky0398reco@gmail.com'` and `email_verified: false` attempts `update` on `/siteConfig/main`.
2. **Shadow Field Injection on Order Create**: Anonymous user posts `{ order_code: 'DK-ABC123', full_name: 'Alice', contact: '@alice', service: '3D', status: 'new', createdAt: SERVER_TIME, updatedAt: SERVER_TIME, isAdmin: true }`.
3. **Order Status Escalation on Create**: Anonymous user creates an order with `status: 'completed'`.
4. **Public Order Scraping (List)**: Anonymous or non-admin user runs `list` on `/orders`.
5. **Public Order Read (Get)**: Non-admin signed-in user reads `/orders/order-1`.
6. **Self-Promotion to Admin**: Non-admin signed-in user runs `setDoc` on `/admins/<their-uid>`.
7. **Forged Timestamp on Create**: Anonymous user submits an order with a client-backdated `createdAt` timestamp.
8. **ID Poisoning**: Admin attempts `create` on `/portfolio/<200-char-junk-id>` or ID containing spaces/symbols.
9. **XSS Image URL Scheme**: Admin attempts `create` on `/portfolio/bad1` with `image_url: 'javascript:alert(1)'`.
10. **Value Poisoning on Update**: Admin attempts `update` on `/siteConfig/main` with `marqueeSpeed: 9999` or `marqueeSpeed: 'fast'`.
11. **Immutable `createdAt` Tampering**: Admin attempts `update` on `/orders/order-1` changing `createdAt`.
12. **Unbounded Array / Denial-of-Wallet**: Admin attempts `update` on `/siteConfig/main` with 100 items in `categories` or 50 items in `stats`.
