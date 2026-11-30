# One Piece Agency — Complete Booking & Management Platform

**Run Last Win First** • **Luxury • Modern • Trusted**  
Kurnool, Andhra Pradesh — Pin `518001` • `https://onepieceagency.in`

## Project Structure

```text
one-piece-agency/
├── frontend/
│   ├── public/               # CNAME, robots.txt, sitemap.xml, favicon.svg
│   ├── src/
│   │   ├── components/       # Navbar, AuthModal, BookingModal, ReceiptModal, CompassEmblem
│   │   ├── pages/            # Public LandingPage & Packages catalog
│   │   ├── customer/         # CustomerDashboard (Bookings, Payments, Receipts, Profile)
│   │   ├── admin/            # AdminDashboard (11 modules + Approvals + Manual Alerts)
│   │   ├── services/         # REST API client & Razorpay Checkout helper
│   │   ├── context/          # AuthContext (JWT, Google OAuth, OTP Verification)
│   │   └── data/             # Agency branding & core services
│   └── package.json
├── backend/
│   ├── app/
│   │   ├── routers/          # auth, catalog, bookings, payments, admin
│   │   ├── models/           # SQLAlchemy PostgreSQL models
│   │   ├── schemas/          # Pydantic request/response schemas
│   │   ├── services/         # Booking workflow & payment rules, seed data
│   │   ├── payments/         # Razorpay order creation, HMAC verification, webhooks, refunds
│   │   ├── notifications/    # WhatsApp Business Cloud API & Email (Resend / SMTP)
│   │   ├── auth/             # JWT, bcrypt, Google ID token verification
│   │   └── main.py
│   ├── tests/
│   ├── Dockerfile
│   ├── .env.example
│   └── requirements.txt
└── docker-compose.yml
```

## Booking & Payment Workflows

| Service | Booking Type | Payment Rule |
|---|---|---|
| Tickets | Booking form | Full amount |
| Tours | Package | Full payment |
| Tours | Customized | Advance payment after agency accepts & customer confirms |
| Events | Package | Full payment |
| Events | Customized | Full payment after both parties accept |
| Logistics | Booking form | Full payment |

## Quick Start

### 1. Backend + PostgreSQL (Docker Compose)
```bash
cp backend/.env.example backend/.env
# Fill in RAZORPAY_*, WHATSAPP_*, SMTP/RESEND_*, GOOGLE_CLIENT_ID, and JWT_SECRET_KEY
docker compose up --build
```
Or run FastAPI locally with Python 3.12:
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (React + Vite)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Production build (`frontend/dist`) is automatically deployed to `https://onepieceagency.in` via `.github/workflows/deploy.yml`.

## Proprietors
- **Bommana Praveen Kumar Reddy** — `+91 9581397831`
- **Paladi Yugandhar** — `+91 7337475787`
