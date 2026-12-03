# Security Architecture (`SECURITY.md`)

1. **Password Hashing**: Argon2id via `pwdlib[argon2]` / `argon2-cffi`. Plaintext passwords are never logged, stored, or emailed.
2. **Token & Cookie Security**:
   - Short-lived JWT access tokens (`ACCESS_TOKEN_EXPIRE_MINUTES=15`).
   - Rotating opaque refresh tokens stored as SHA-256 hashes in `auth_sessions` and delivered in `HttpOnly`, `SameSite=Lax` (`Secure` in production) cookies.
   - Refresh and logout endpoints enforce CSRF double-submit header validation when using cookies.
   - Session revocation supported on logout, password reset, and account deletion request.
3. **Authorization & RBAC**:
   - Two roles: `customer` and `admin`. No public admin registration endpoint; initial admin is bootstrapped via CLI (`python -m app.cli create-admin`) using env variables.
   - Object-level ownership checks on all customer bookings, attachments, quotations, invoices, receipts, and addresses.
4. **Financial & Payment Integrity**:
   - All money stored as integer **paise** (`BigInteger`); zero floating-point math.
   - Payable totals are computed strictly server-side from database records.
   - Razorpay payment verification checks HMAC-SHA256 signature (`order_id|payment_id`) and payment state; webhooks verify `X-Razorpay-Signature` on the raw request body and persist idempotent `payment_webhook_events` records.
   - Refunds are capped at `captured_amount - already_refunded_amount` and require admin role + audit log entry.
5. **Rate Limiting & Headers**:
   - Sliding-window rate limiting (Redis-backed with in-memory fallback) on `/api/v1/auth/login`, `/register`, `/verify-email`, `/resend-verification`, and `/forgot-password`.
   - Security headers middleware: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`.
6. **File Uploads**:
   - Extension allowlist + MIME validation + magic-byte inspection + size cap (10 MB).
   - Private storage only (authenticated download endpoint verifying booking ownership or admin role; optional S3 private bucket).
7. **Audit Logging & Redaction**:
   - Every critical admin mutation (booking acceptance/rejection, quotation creation/send, worker assignment, refund, settings/catalog update) writes an `audit_logs` record with actor ID, action, entity, diff/metadata, IP, and timestamp.
   - Structured JSON logger redacts `password`, `token`, `authorization`, `secret`, and `signature` fields.
