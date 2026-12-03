# ONE PIECE AGENCY — Implementation Tasks

- [x] Inspect existing `frontend/`, `backend/`, and GitHub Pages setup
- [x] Create `PROJECT_PROGRESS.md`, `TASKS.md`, `API_SETUP.md`, `SECURITY.md`, `DEPLOYMENT.md`
- [x] Upgrade backend to `app/api/v1/`, `core/`, `db/`, `models/`, `schemas/`, `services/`, `integrations/`, `tasks/`, `templates/`, `alembic/`
- [x] Implement integer-paise financial fields across all models & schemas
- [x] Implement Argon2 password hashing, JWT + HttpOnly refresh cookie rotation, CSRF protection, rate limiting, and admin CLI bootstrap (`python -m app.cli create-admin`)
- [x] Create Alembic migrations covering all normalized tables
- [x] Seed all 11 categories (A–K), subcategories, demo services/packages (explicitly tagged as demo data), dynamic form fields, service areas (`518001` Kurnool), slots, catering menus, and notification templates
- [x] Implement Razorpay order creation, HMAC verification, idempotent webhook reconciliation, and refund constraints
- [x] Implement Celery + Redis background workers for WhatsApp Business Cloud API and Resend/SMTP email with dry-run & retry tracking
- [x] Implement ReportLab PDF generation for Quotations and Invoices + authenticated private file storage (+ S3 adapter)
- [x] Migrate frontend to TypeScript, Tailwind CSS, React Router, TanStack Query, Axios, React Hook Form + Zod, Recharts, and Sonner toast notifications
- [x] Build all public service pages, policy pages, auth pages, Customer Dashboard pages, and Admin Panel (`/admin`) modules
- [x] Run backend Pytest suite, TypeScript typecheck, production Vite build, live backend+frontend startup verification, and Playwright browser E2E tests
