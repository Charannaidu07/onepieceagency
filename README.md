# One Piece Agency — Full-Stack Production Platform

**Tagline:** RUN LAST WIN FIRST  
**Location:** Kurnool, Andhra Pradesh, India — PIN `518001`  
**Proprietors:** Bommana Praveen Kumar Reddy (`+91 9581397831`) & Paladi Yugandhar (`+91 7337475787`)

## Directory Structure

```text
one-piece-agency/
├── frontend/
│   ├── public/                     # CNAME, favicon.svg, robots.txt, sitemap.xml
│   ├── src/
│   │   ├── components/             # CompassEmblem, DynamicBookingForm, FloatingWhatsApp
│   │   ├── contexts/               # AuthContext (JWT + cookie refresh + Google OAuth)
│   │   ├── features/
│   │   │   ├── admin/              # AdminPanelPage (/admin)
│   │   │   └── customer/           # CustomerDashboardPages, Checkout, Payment Success/Failure
│   │   ├── layouts/                # MainLayout (responsive nav, mobile drawer, footer)
│   │   ├── pages/                  # HomePage, ServicesCatalogPage, AuthPages, InfoPages
│   │   ├── routes/                 # AppRoutes (all public, customer, and /admin routes)
│   │   ├── services/               # http.ts (Axios + refresh interceptor), razorpay.ts
│   │   ├── types/                  # TypeScript interfaces
│   │   └── utils/                  # formatPaiseToINR, formatIST, getCookie
│   ├── tests/                      # Playwright E2E tests (e2e.spec.ts)
│   ├── package.json
│   ├── playwright.config.ts
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── .env.example
├── backend/
│   ├── alembic/                    # Alembic config & initial schema migration
│   ├── app/
│   │   ├── api/v1/                 # auth, catalog, users, bookings, payments, webhooks, admin
│   │   ├── core/                   # config, structured JSON logging, Argon2/JWT security, rate limiter
│   │   ├── db/                     # SQLAlchemy 2 session/base, seed.py (11 categories A-K)
│   │   ├── integrations/           # razorpay, whatsapp, email, google, storage (local + S3)
│   │   ├── models/                 # Normalized PostgreSQL models (integer paise, UTC timestamps)
│   │   ├── schemas/                # Pydantic v2 schemas
│   │   ├── services/               # booking_engine.py, ticket_provider.py
│   │   ├── tasks/                  # Celery app & idempotent notification/reminder workers
│   │   ├── templates/pdf/          # ReportLab PDF generators (Invoices & Quotations)
│   │   ├── cli.py                  # `create-admin` and `seed` CLI commands
│   │   └── main.py
│   ├── tests/                      # Pytest suite (`test_v1_platform.py`)
│   ├── alembic.ini
│   ├── Dockerfile
│   ├── requirements.txt
│   └── .env.example
├── infrastructure/
│   ├── nginx/onepiece.conf         # HTTPS Nginx reverse proxy config
│   ├── scripts/                    # backup_db.sh, restore_db.sh, deploy.sh, validate_env.py
│   └── backups/
├── .github/workflows/              # ci.yml & deploy.yml
├── docker-compose.yml              # Local stack (PostgreSQL 16 + Redis 7 + FastAPI + Celery)
├── docker-compose.prod.yml         # Production VPS stack
├── API_SETUP.md                    # External API & credential guide
├── DEPLOYMENT.md                   # VPS & Let's Encrypt deployment guide
├── SECURITY.md                     # Security architecture
├── PROJECT_PROGRESS.md             # Phase-by-phase verified status
└── TASKS.md                        # Implementation checklist
```

## Exact Local Execution Commands

### Option A: Docker Compose (PostgreSQL 16 + Redis 7 + FastAPI + Celery)
```bash
cp backend/.env.example backend/.env
# Edit backend/.env with a strong 32+ char SECRET_KEY and API credentials
docker compose up --build -d
docker compose exec backend alembic upgrade head
docker compose exec backend python -m app.cli seed
docker compose exec backend python -m app.cli create-admin
```

### Option B: Local Python + Vite Development
1. **Backend**:
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate      # Windows (or `source .venv/bin/activate` on Linux/macOS)
pip install -r requirements.txt
alembic upgrade head
python -m app.cli seed
python -m app.cli create-admin
uvicorn app.main:app --reload --port 8000
```
2. **Frontend**:
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

## Database Migration & Admin Bootstrap Commands
- Generate migration: `cd backend && alembic revision --autogenerate -m "<message>"`
- Apply migrations: `cd backend && alembic upgrade head`
- Rollback one revision: `cd backend && alembic downgrade -1`
- Bootstrap/reset admin from `ADMIN_EMAIL` & `ADMIN_PASSWORD`: `cd backend && python -m app.cli create-admin`

## Automated Tests
- Backend Pytest: `cd backend && pytest tests/test_v1_platform.py -v`
- Frontend TypeScript + Build: `cd frontend && npm run typecheck && npm run build`
- Playwright E2E (with backend on `:8000` and frontend on `:5173`): `cd frontend && npx playwright test`
