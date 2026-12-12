# API & External Credentials Setup Guide (`API_SETUP.md`)

This document explains every external integration and environment variable required by **One Piece Agency**.

## 1. PostgreSQL & Redis
- **PostgreSQL 16** (`DATABASE_URL`):
  - Local Docker Compose: `postgresql+psycopg://onepiece:onepiece_dev_password@postgres:5432/onepiece_agency`
  - Production VPS: Use a strong generated password and restrict port `5432` to the internal Docker network.
- **Redis 7** (`REDIS_URL`):
  - Local Docker Compose: `redis://redis:6379/0`
  - Used for Celery task queue, rate limiting, and idempotent background notification retries.

## 2. Razorpay (Payments & Webhooks)
1. Sign in to the [Razorpay Dashboard](https://dashboard.razorpay.com/) in **Test Mode** first.
2. Generate API Keys under **Account & Settings → API Keys**:
   - `RAZORPAY_KEY_ID` (starts with `rzp_test_` in test mode, `rzp_live_` in production)
   - `RAZORPAY_KEY_SECRET` (never expose in frontend!)
   - `RAZORPAY_MODE=test` (switch to `live` only after KYC and full integration verification)
3. Configure Webhooks under **Account & Settings → Webhooks**:
   - URL: `https://api.onepieceagency.in/api/v1/webhooks/razorpay`
   - Secret: set the exact secret in `RAZORPAY_WEBHOOK_SECRET`
   - Events to subscribe: `payment.captured`, `payment.failed`, `refund.created`, `refund.processed`
4. Frontend public key: set `VITE_RAZORPAY_KEY_ID` (note: backend `/api/v1/payments/create-order` also returns `key_id` safely).

## 3. Meta WhatsApp Business Cloud API
1. Create a Meta App at [Meta for Developers](https://developers.facebook.com/) and add the **WhatsApp** product.
2. Obtain from **WhatsApp → API Setup**:
   - `WHATSAPP_ACCESS_TOKEN` (permanent System User token for production)
   - `WHATSAPP_PHONE_NUMBER_ID`
   - `WHATSAPP_BUSINESS_ACCOUNT_ID`
   - `META_GRAPH_API_VERSION=v20.0`
3. Configure WhatsApp Webhook (`https://api.onepieceagency.in/api/v1/webhooks/whatsapp`):
   - `WHATSAPP_VERIFY_TOKEN`: random verification string for Meta's `GET` challenge
   - `META_APP_SECRET`: used to verify `X-Hub-Signature-256` on incoming status webhooks
4. Configure agency recipient numbers (comma-separated E.164 digits without `+`):
   - `WHATSAPP_AGENCY_RECIPIENTS=919581397831,917337475787`
5. Until credentials are configured, set `NOTIFICATION_DRY_RUN=true`. Pending/dry-run messages are stored explicitly in `notifications` / `notification_attempts` and never falsely marked as delivered.

## 4. Email Service (Gmail SMTP `onepieceagency95@gmail.com` / Resend)
- **Gmail SMTP (Fastest for `onepieceagency95@gmail.com`)**:
  1. Open [Google Account Security](https://myaccount.google.com/security) for `onepieceagency95@gmail.com` and enable **2-Step Verification**.
  2. Create a 16-character **App Password** (under *App passwords* → Mail).
  3. Either paste that 16-character App Password directly inside **Admin Panel (`/admin`) → WhatsApp & Email → Mail Configuration**, or set it in Render Env Vars:
     - `SMTP_HOST=smtp.gmail.com`
     - `SMTP_PORT=587`
     - `SMTP_USER=onepieceagency95@gmail.com`
     - `SMTP_PASSWORD=<16-char-app-password>`
     - `EMAIL_FROM=One Piece Agency <onepieceagency95@gmail.com>`
     - `AGENCY_EMAIL_RECIPIENTS=onepieceagency95@gmail.com`
     - `NOTIFICATION_DRY_RUN=false`
- **Resend (Optional custom domain `@onepieceagency.in`)**:
  1. Create an API key at [Resend](https://resend.com/) and verify your domain `onepieceagency.in` (SPF/DKIM DNS records).
  2. Set `RESEND_API_KEY=re_...` and `EMAIL_FROM=One Piece Agency <noreply@onepieceagency.in>`.

## 5. Google OAuth 2.0
1. Open [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials).
2. Create an **OAuth 2.0 Client ID** (Web application).
3. Add Authorized JavaScript origins: `http://localhost:5173`, `https://onepieceagency.in`, `https://www.onepieceagency.in`.
4. Set `GOOGLE_CLIENT_ID` in `backend/.env` and `VITE_GOOGLE_CLIENT_ID` in `frontend/.env`.

## 6. S3-Compatible Private Object Storage (Optional for Production)
- Local development uses private filesystem storage (`STORAGE_PROVIDER=local`, `UPLOAD_DIR=./uploads`).
- For production S3 / Cloudflare R2 / MinIO:
  - Set `STORAGE_PROVIDER=s3`, `S3_ENDPOINT_URL`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION`.
  - Files are always served via authenticated backend authorization checks or short-lived signed URLs.
