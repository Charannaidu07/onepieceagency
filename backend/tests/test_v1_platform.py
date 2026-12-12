import hashlib
import hmac
import json
import os
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    tmp_dir = tmp_path_factory.mktemp("onepiece_v2_test")
    db_file = tmp_dir / "test_v2.db"
    upload_dir = tmp_dir / "uploads"

    os.environ["APP_ENV"] = "test"
    os.environ["DATABASE_URL"] = f"sqlite:///{db_file.as_posix()}"
    os.environ["UPLOAD_DIR"] = str(upload_dir)
    os.environ["SECRET_KEY"] = "test-secret-key-at-least-32-chars-long!!"
    os.environ["RAZORPAY_KEY_ID"] = "rzp_test_onepiece"
    os.environ["RAZORPAY_KEY_SECRET"] = "test_rzp_secret_123456"
    os.environ["RAZORPAY_WEBHOOK_SECRET"] = "test_wh_secret_123456"
    os.environ["ADMIN_EMAIL"] = "admin@onepieceagency.in"
    os.environ["ADMIN_PASSWORD"] = "AdminStrongPass123!"
    os.environ["NOTIFICATION_DRY_RUN"] = "true"
    os.environ["CELERY_TASK_ALWAYS_EAGER"] = "true"

    from app.core.config import get_settings

    get_settings.cache_clear()

    from app.main import app

    with TestClient(app) as c:
        yield c


def _sign_rzp(order_id: str, payment_id: str) -> str:
    msg = f"{order_id}|{payment_id}".encode("utf-8")
    return hmac.new(b"test_rzp_secret_123456", msg, hashlib.sha256).hexdigest()


def _sign_wh(raw: bytes) -> str:
    return hmac.new(b"test_wh_secret_123456", raw, hashlib.sha256).hexdigest()


def test_catalog_seeded_all_11_categories(client: TestClient):
    res = client.get("/api/v1/categories")
    assert res.status_code == 200
    cats = res.json()
    assert len(cats) == 11
    slugs = {c["slug"] for c in cats}
    assert {"tickets-booking", "tours-and-travels", "event-management", "logistics", "pest-control", "home-cleaning", "home-repairs", "appliance-services", "beauty-services", "photography", "catering"}.issubset(slugs)


def test_auth_argon2_verify_refresh_reset_and_google(client: TestClient):
    reg = client.post(
        "/api/v1/auth/register",
        json={"name": "Arjun Rao", "phone": "9876543210", "email": "arjun@example.com", "password": "Password123!"},
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    assert reg.json()["user"]["is_verified"] is False

    # Verified email required before booking
    svcs = client.get("/api/v1/services").json()
    unverified_try = client.post(
        "/api/v1/bookings",
        headers={"Authorization": f"Bearer {token}"},
        json={"service_id": svcs[0]["id"], "title": "Should Fail"},
    )
    assert unverified_try.status_code == 403

    # Verify using token from DB + verify Argon2 hash format
    from app.db.session import SessionLocal
    from app.models import User, VerificationToken
    from app.core.security import generate_otp, sha256_hex

    db = SessionLocal()
    try:
        u = db.query(User).filter(User.email == "arjun@example.com").first()
        assert u.password_hash.startswith("$argon2")
        vt = db.query(VerificationToken).filter(VerificationToken.user_id == u.id).first()
        new_otp = generate_otp()
        vt.otp_hash = sha256_hex(new_otp)
        db.commit()
    finally:
        db.close()

    ver = client.post("/api/v1/auth/verify-email", json={"email": "arjun@example.com", "otp": new_otp})
    assert ver.status_code == 200
    assert ver.json()["is_verified"] is True

    # Refresh token rotation with CSRF header
    login_res = client.post("/api/v1/auth/login", json={"email": "arjun@example.com", "password": "Password123!"})
    assert login_res.status_code == 200
    csrf_cookie = login_res.cookies.get("opa_csrf_token")
    assert csrf_cookie
    ref_res = client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": csrf_cookie})
    assert ref_res.status_code == 200
    assert ref_res.json()["access_token"]

    # Google OAuth mocked validation
    with patch("app.api.v1.auth.verify_google_token") as mock_g:
        mock_g.return_value = {"sub": "google-sub-1", "email": "guser@example.com", "name": "Google User", "email_verified": True}
        g_res = client.post("/api/v1/auth/google", json={"id_token": "mock-id-token"})
        assert g_res.status_code == 200
        assert g_res.json()["user"]["is_verified"] is True

    # Customer cannot hit admin endpoint
    assert client.get("/api/v1/admin/dashboard", headers={"Authorization": f"Bearer {token}"}).status_code == 403


def test_full_booking_quotation_payment_webhook_refund_pdf_and_isolation(client: TestClient):
    cust_login = client.post("/api/v1/auth/login", json={"email": "arjun@example.com", "password": "Password123!"})
    cust_token = cust_login.json()["access_token"]

    other_login = client.post("/api/v1/auth/register", json={"name": "Other User", "phone": "9998887776", "email": "other@example.com", "password": "Password123!"})
    other_token = other_login.json()["access_token"]

    admin_login = client.post("/api/v1/auth/login", json={"email": "admin@onepieceagency.in", "password": "AdminStrongPass123!"})
    assert admin_login.status_code == 200
    admin_token = admin_login.json()["access_token"]

    # Find customized tour service
    tour_svc = client.get("/api/v1/services/customized-tours").json()

    # Dynamic validation failure (missing required fields)
    bad_b = client.post(
        "/api/v1/bookings",
        headers={"Authorization": f"Bearer {cust_token}"},
        json={"service_id": tour_svc["id"], "booking_mode": "customized", "title": "Bad Tour", "form_responses": {}},
    )
    assert bad_b.status_code == 422

    # Valid customized tour submission
    good_b = client.post(
        "/api/v1/bookings",
        headers={"Authorization": f"Bearer {cust_token}"},
        json={
            "service_id": tour_svc["id"],
            "booking_mode": "customized",
            "title": "Kurnool to Munnar Family Tour",
            "preferred_date": "2026-12-20",
            "preferred_time_slot": "09:00 AM - 11:00 AM",
            "form_responses": {
                "destination": "Munnar & Alleppey",
                "tour_type": "Family",
                "days_nights": "5D/4N",
                "travelers": 4,
                "hotel_tier": "4 Star",
                "budget_notes": "Private Innova from Kurnool",
            },
        },
    )
    assert good_b.status_code == 201
    booking = good_b.json()
    assert booking["reference_code"].startswith("OPA-")
    assert booking["booking_status"] == "REQUEST_SUBMITTED"

    # Other customer cannot read this booking
    assert client.get(f"/api/v1/bookings/{booking['id']}", headers={"Authorization": f"Bearer {other_token}"}).status_code == 404

    # Upload valid text attachment & verify unauthorized user cannot download
    up = client.post(
        f"/api/v1/bookings/{booking['id']}/attachments",
        headers={"Authorization": f"Bearer {cust_token}"},
        files={"file": ("itinerary.txt", b"Day 1 Kurnool to Kochi", "text/plain")},
    )
    assert up.status_code == 200
    att_id = up.json()["attachments"][0]["id"]
    assert client.get(f"/api/v1/bookings/{booking['id']}/attachments/{att_id}/download", headers={"Authorization": f"Bearer {other_token}"}).status_code == 403

    # Admin sends quotation v1 -> revises to v2 (resets acceptance)
    q1 = client.post(
        "/api/v1/admin/quotations",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"booking_id": booking["id"], "items": [{"description": "Tour Package Base", "quantity": 1, "unit_price_paise": 5000000}], "advance_paise": 1500000},
    )
    assert q1.status_code == 201

    q2 = client.post(
        "/api/v1/admin/quotations",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"booking_id": booking["id"], "items": [{"description": "Tour Package Revised", "quantity": 1, "unit_price_paise": 4000000}], "advance_paise": 1000000},
    )
    assert q2.status_code == 201
    q2_id = q2.json()["id"]

    # Quotation PDF download
    q_pdf = client.get(f"/api/v1/quotations/{q2_id}/pdf", headers={"Authorization": f"Bearer {cust_token}"})
    assert q_pdf.status_code == 200
    assert q_pdf.content.startswith(b"%PDF")

    # Customer accepts v2 -> status becomes PAYMENT_PENDING
    acc = client.post(f"/api/v1/quotations/{q2_id}/accept", headers={"Authorization": f"Bearer {cust_token}"}, json={"note": "Confirmed"})
    assert acc.status_code == 200
    assert acc.json()["booking_status"] == "PAYMENT_PENDING"

    # Razorpay advance order (10,000 INR = 1,000,000 paise)
    with patch("app.api.v1.payments.create_order") as mock_ord:
        mock_ord.return_value = {"id": "order_v2_adv", "amount": 1000000, "currency": "INR"}
        ord_res = client.post("/api/v1/payments/create-order", headers={"Authorization": f"Bearer {cust_token}"}, json={"booking_id": booking["id"]})
    assert ord_res.status_code == 200
    assert ord_res.json()["amount_paise"] == 1000000

    # Bad signature rejected
    assert client.post(
        "/api/v1/payments/verify",
        headers={"Authorization": f"Bearer {cust_token}"},
        json={"booking_id": booking["id"], "razorpay_order_id": "order_v2_adv", "razorpay_payment_id": "pay_v2_adv", "razorpay_signature": "bad"},
    ).status_code == 400

    # Valid signature succeeds + generates PDF invoice
    ver_res = client.post(
        "/api/v1/payments/verify",
        headers={"Authorization": f"Bearer {cust_token}"},
        json={"booking_id": booking["id"], "razorpay_order_id": "order_v2_adv", "razorpay_payment_id": "pay_v2_adv", "razorpay_signature": _sign_rzp("order_v2_adv", "pay_v2_adv"), "method": "upi"},
    )
    assert ver_res.status_code == 200
    assert ver_res.json()["booking_status"] == "ADVANCE_PAID"
    inv_id = ver_res.json()["invoice_id"]

    inv_pdf = client.get(f"/api/v1/invoices/{inv_id}/download", headers={"Authorization": f"Bearer {cust_token}"})
    assert inv_pdf.status_code == 200
    assert inv_pdf.content.startswith(b"%PDF")

    # Balance order + Razorpay webhook + duplicate webhook replay check
    with patch("app.api.v1.payments.create_order") as mock_ord:
        mock_ord.return_value = {"id": "order_v2_bal", "amount": 3000000, "currency": "INR"}
        bal_res = client.post("/api/v1/payments/create-order", headers={"Authorization": f"Bearer {cust_token}"}, json={"booking_id": booking["id"], "payment_type": "balance"})
    assert bal_res.status_code == 200

    wh_body = json.dumps({"id": "evt_bal_1", "event": "payment.captured", "payload": {"payment": {"entity": {"id": "pay_v2_bal", "order_id": "order_v2_bal", "method": "card"}}}}).encode("utf-8")
    assert client.post("/api/v1/webhooks/razorpay", content=wh_body, headers={"X-Razorpay-Signature": "bad"}).status_code == 400
    wh_ok = client.post("/api/v1/webhooks/razorpay", content=wh_body, headers={"X-Razorpay-Signature": _sign_wh(wh_body), "X-Razorpay-Event-Id": "evt_bal_1"})
    assert wh_ok.status_code == 200
    wh_dup = client.post("/api/v1/webhooks/razorpay", content=wh_body, headers={"X-Razorpay-Signature": _sign_wh(wh_body), "X-Razorpay-Event-Id": "evt_bal_1"})
    assert wh_dup.json()["duplicate"] is True

    # Refund constraint check (exceeds captured -> 400)
    pay_id = ver_res.json()["payment_id"]
    assert client.post(
        f"/api/v1/admin/payments/{pay_id}/refund",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"amount_paise": 99999999, "reason": "Too big"},
    ).status_code == 400

    # Notification dry-run check & Admin reports/CSV export
    notifs = client.get("/api/v1/admin/notifications", headers={"Authorization": f"Bearer {admin_token}"}).json()
    assert len(notifs) > 0
    assert all(n["status"] == "DRY_RUN" for n in notifs)

    csv_res = client.get("/api/v1/admin/reports/export", headers={"Authorization": f"Bearer {admin_token}"})
    assert csv_res.status_code == 200
    assert "OPA-" in csv_res.text


def test_worker_conflict_prevention(client: TestClient):
    admin_token = client.post("/api/v1/auth/login", json={"email": "admin@onepieceagency.in", "password": "AdminStrongPass123!"}).json()["access_token"]
    cust_token = client.post("/api/v1/auth/login", json={"email": "arjun@example.com", "password": "Password123!"}).json()["access_token"]

    svc = client.get("/api/v1/services/home-deep-cleaning").json()
    b1 = client.post("/api/v1/bookings", headers={"Authorization": f"Bearer {cust_token}"}, json={"service_id": svc["id"], "title": "Cleaning 1", "form_responses": {"cleaning_scope": "Full Home Deep Cleaning", "bhk": "2 BHK", "furnished_status": "Furnished", "pin_code": "518001"}}).json()
    b2 = client.post("/api/v1/bookings", headers={"Authorization": f"Bearer {cust_token}"}, json={"service_id": svc["id"], "title": "Cleaning 2", "form_responses": {"cleaning_scope": "Full Home Deep Cleaning", "bhk": "2 BHK", "furnished_status": "Furnished", "pin_code": "518001"}}).json()

    workers = client.get("/api/v1/admin/workers", headers={"Authorization": f"Bearer {admin_token}"}).json()
    wid = workers[0]["id"]

    a1 = client.post(
        f"/api/v1/admin/bookings/{b1['id']}/assign",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"worker_id": wid, "appointment_date": "2026-12-25", "time_slot": "09:00 AM - 11:00 AM"},
    )
    assert a1.status_code == 200

    a2 = client.post(
        f"/api/v1/admin/bookings/{b2['id']}/assign",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"worker_id": wid, "appointment_date": "2026-12-25", "time_slot": "09:00 AM - 11:00 AM"},
    )
    assert a2.status_code == 409


def test_admin_service_crud_help_enquiries_and_google_clock_skew(client: TestClient):
    admin_token = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@onepieceagency.in", "password": "AdminStrongPass123!"},
    ).json()["access_token"]
    headers = {"Authorization": f"Bearer {admin_token}"}

    cats = client.get("/api/v1/categories").json()
    cat_id = cats[0]["id"]

    # Create service
    created = client.post(
        "/api/v1/admin/services",
        headers=headers,
        json={
            "category_id": cat_id,
            "name": "VIP Lounge Booking",
            "slug": "vip-lounge-booking",
            "description": "Custom airport lounge assistance",
            "pricing_model": "fixed",
            "payment_policy": "full",
            "base_price_paise": 150000,
            "is_active": True,
        },
    )
    assert created.status_code == 201
    svc_id = created.json()["id"]

    # Admin list sees created service
    adm_svcs = client.get("/api/v1/admin/services", headers=headers)
    assert adm_svcs.status_code == 200
    assert any(s["id"] == svc_id for s in adm_svcs.json())

    # Update service
    patched = client.patch(
        f"/api/v1/admin/services/{svc_id}",
        headers=headers,
        json={"name": "VIP Lounge Concierge", "base_price_paise": 200000, "is_active": False},
    )
    assert patched.status_code == 200
    assert patched.json()["base_price_paise"] == 200000
    assert patched.json()["is_active"] is False

    # Replace custom form fields
    ff = client.put(
        f"/api/v1/admin/services/{svc_id}/form-fields",
        headers=headers,
        json=[
            {
                "field_key": "lounge_tier",
                "label": "Lounge Tier",
                "field_type": "dropdown",
                "options_json": ["Silver", "Gold"],
                "is_required": True,
                "sort_order": 0,
            }
        ],
    )
    assert ff.status_code == 200
    assert ff.json()["updated"] == 1

    # Add, update & delete package
    pkg = client.post(
        "/api/v1/admin/packages",
        headers=headers,
        json={
            "service_id": svc_id,
            "name": "Executive Gold Pass",
            "slug": "vip-lounge-exec-gold",
            "price_paise": 250000,
            "is_customizable": True,
        },
    )
    assert pkg.status_code == 201
    pkg_id = pkg.json()["id"]
    assert client.patch(f"/api/v1/admin/packages/{pkg_id}", headers=headers, json={"is_customizable": False}).status_code == 200
    assert client.delete(f"/api/v1/admin/packages/{pkg_id}", headers=headers).json()["deleted"] is True

    # Delete unused service
    deleted = client.delete(f"/api/v1/admin/services/{svc_id}", headers=headers)
    assert deleted.status_code == 200
    assert deleted.json()["deleted"] is True

    # Help / Contact enquiry submission -> visible in admin -> status update
    enq_res = client.post(
        "/api/v1/contact",
        json={
            "name": "Kiran Kumar",
            "phone": "9876501234",
            "email": "kiran@example.com",
            "subject": "Need Help With Bus Booking",
            "message": "Please share sleeper coach availability from Kurnool to Hyderabad.",
        },
    )
    assert enq_res.status_code == 201
    enq_id = enq_res.json()["id"]

    adm_enqs = client.get("/api/v1/admin/enquiries", headers=headers)
    assert adm_enqs.status_code == 200
    assert any(e["id"] == enq_id and e["status"] == "OPEN" for e in adm_enqs.json())

    enq_patch = client.patch(
        f"/api/v1/admin/enquiries/{enq_id}",
        headers=headers,
        json={"status": "RESOLVED", "reply_message": "Seats confirmed for 10 PM departure."},
    )
    assert enq_patch.status_code == 200
    assert enq_patch.json()["status"] == "RESOLVED"

    # Google OAuth verification passes clock_skew_in_seconds=60
    os.environ["GOOGLE_CLIENT_ID"] = "test-google-client.apps.googleusercontent.com"
    from app.core.config import get_settings

    get_settings.cache_clear()
    with patch("app.integrations.google.oauth.google_id_token.verify_oauth2_token") as mock_verify:
        mock_verify.return_value = {
            "sub": "google-sub-clock-test",
            "email": "googleuser@example.com",
            "name": "Google User",
            "email_verified": True,
        }
        g_res = client.post("/api/v1/auth/google", json={"id_token": "dummy-jwt-token"})
        assert g_res.status_code == 200
        assert g_res.json()["user"]["email"] == "googleuser@example.com"
        _, kwargs = mock_verify.call_args
        assert kwargs.get("clock_skew_in_seconds") == 60


def test_admin_mail_config_and_smtp_delivery(client: TestClient):
    admin_token = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@onepieceagency.in", "password": "AdminStrongPass123!"},
    ).json()["access_token"]
    headers = {"Authorization": f"Bearer {admin_token}"}

    # Save runtime Gmail SMTP config & disable dry-run
    put_res = client.put(
        "/api/v1/admin/notifications/config",
        headers=headers,
        json={
            "dry_run": False,
            "smtp_host": "smtp.gmail.com",
            "smtp_port": 587,
            "smtp_user": "onepieceagency95@gmail.com",
            "smtp_password": "abcd efgh ijkl mnop",
            "smtp_use_tls": True,
            "email_from": "One Piece Agency <onepieceagency95@gmail.com>",
            "agency_email_recipients": "onepieceagency95@gmail.com",
        },
    )
    assert put_res.status_code == 200
    assert put_res.json()["dry_run"] is False
    assert put_res.json()["smtp_password_set"] is True
    assert put_res.json()["email_provider"] == "smtp"

    # Secret value must be masked in /admin/settings
    settings_rows = client.get("/api/v1/admin/settings", headers=headers).json()
    pw_row = next(r for r in settings_rows if r["key"] == "mail.smtp_password")
    assert pw_row["value"] == "••••••••"
    assert pw_row["is_public"] is False

    # Send test email through mocked SMTP
    with patch("app.integrations.email.mailer.smtplib.SMTP") as mock_smtp:
        smtp_inst = mock_smtp.return_value.__enter__.return_value
        test_res = client.post(
            "/api/v1/admin/notifications/test-email",
            headers=headers,
            json={"to_email": "onepieceagency95@gmail.com"},
        )
        assert test_res.status_code == 200
        assert test_res.json()["status"] == "SENT"
        assert smtp_inst.starttls.called
        assert smtp_inst.login.called
        assert smtp_inst.send_message.called

    # Google Apps Script / HTTPS Webhook relay sends over port 443 cleanly
    wh_cfg = client.put(
        "/api/v1/admin/notifications/config",
        headers=headers,
        json={
            "dry_run": False,
            "email_webhook_url": "https://script.google.com/macros/s/demo-exec/exec",
            "smtp_user": "onepieceagency95@gmail.com",
            "agency_email_recipients": "onepieceagency95@gmail.com",
        },
    )
    assert wh_cfg.status_code == 200
    assert wh_cfg.json()["email_provider"] == "apps_script"

    with patch("app.integrations.email.mailer.httpx.post") as mock_post:
        mock_post.return_value.status_code = 200
        mock_post.return_value.headers = {"content-type": "application/json"}
        mock_post.return_value.text = '{"ok": true}'
        mock_post.return_value.json.return_value = {"ok": True, "id": "gas-1"}
        wh_test = client.post(
            "/api/v1/admin/notifications/test-email",
            headers=headers,
            json={"to_email": "onepieceagency95@gmail.com"},
        )
        assert wh_test.status_code == 200
        assert wh_test.json()["status"] == "SENT"
        assert mock_post.called


