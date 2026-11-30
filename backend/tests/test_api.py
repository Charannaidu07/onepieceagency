import hashlib
import hmac
import json
import os
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    tmp_dir = tmp_path_factory.mktemp("onepiece_test")
    db_file = tmp_dir / "test.db"
    upload_dir = tmp_dir / "uploads"
    os.environ["DATABASE_URL"] = f"sqlite:///{db_file.as_posix()}"
    os.environ["UPLOAD_DIR"] = str(upload_dir)
    os.environ["RAZORPAY_KEY_ID"] = "rzp_test_onepiece"
    os.environ["RAZORPAY_KEY_SECRET"] = "test_secret_onepiece_123"
    os.environ["RAZORPAY_WEBHOOK_SECRET"] = "test_webhook_secret_456"
    os.environ["ADMIN_EMAIL"] = "admin@onepieceagency.in"
    os.environ["ADMIN_PASSWORD"] = "TestAdminPass123!"

    from app.config import get_settings

    get_settings.cache_clear()

    from app.main import app

    with TestClient(app) as c:
        yield c


def _sign_payment(order_id: str, payment_id: str, secret: str = "test_secret_onepiece_123") -> str:
    msg = f"{order_id}|{payment_id}".encode("utf-8")
    return hmac.new(secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()


def _sign_webhook(raw_body: bytes, secret: str = "test_webhook_secret_456") -> str:
    return hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()


def test_health_and_catalog(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    pkgs = client.get("/api/catalog/packages")
    assert pkgs.status_code == 200
    assert len(pkgs.json()) >= 8


def test_auth_register_verify_reset_and_profile(client: TestClient):
    reg = client.post(
        "/api/auth/register",
        json={
            "name": "Ravi Kumar",
            "phone": "9876543210",
            "email": "ravi@example.com",
            "password": "Password123",
            "city": "Kurnool",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    assert reg.json()["user"]["is_verified"] is False

    # Read OTP from DB for test verification
    from app.database import SessionLocal
    from app.models.user import User

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == "ravi@example.com").first()
        otp = user.otp_code
    finally:
        db.close()

    ver = client.post("/api/auth/verify-email", json={"email": "ravi@example.com", "otp": otp})
    assert ver.status_code == 200
    assert ver.json()["is_verified"] is True

    # Profile update
    upd = client.put(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
        json={"address": "MG Road, Kurnool 518001"},
    )
    assert upd.status_code == 200
    assert upd.json()["address"] == "MG Road, Kurnool 518001"

    # Forgot & Reset password
    fp = client.post("/api/auth/forgot-password", json={"email": "ravi@example.com"})
    assert fp.status_code == 200

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == "ravi@example.com").first()
        reset_otp = user.reset_token
    finally:
        db.close()

    rp = client.post(
        "/api/auth/reset-password",
        json={"email": "ravi@example.com", "token_or_otp": reset_otp, "new_password": "NewPassword123"},
    )
    assert rp.status_code == 200

    login = client.post("/api/auth/login", json={"email": "ravi@example.com", "password": "NewPassword123"})
    assert login.status_code == 200


def test_customized_tour_approval_advance_and_balance_payment(client: TestClient):
    cust_login = client.post("/api/auth/login", json={"email": "ravi@example.com", "password": "NewPassword123"})
    cust_token = cust_login.json()["access_token"]

    admin_login = client.post("/api/auth/login", json={"email": "admin@onepieceagency.in", "password": "TestAdminPass123!"})
    assert admin_login.status_code == 200
    admin_token = admin_login.json()["access_token"]

    # 1. Customer submits customized tour request
    create = client.post(
        "/api/bookings",
        headers={"Authorization": f"Bearer {cust_token}"},
        json={
            "service_category": "tours",
            "booking_type": "customized",
            "sub_category": "Kerala Family Trip",
            "title": "5-Day Munnar & Alleppey Customized Tour",
            "form_details": {"passengers": 4, "departure_city": "Kurnool", "days": 5},
            "total_amount": 0,
        },
    )
    assert create.status_code == 201
    booking = create.json()
    assert booking["payment_rule"] == "advance"
    assert booking["status"] == "pending_agency_review"

    # Cannot pay before approval
    early_order = client.post(
        "/api/payments/create-order",
        headers={"Authorization": f"Bearer {cust_token}"},
        json={"booking_id": booking["id"]},
    )
    assert early_order.status_code == 400

    # 2. Agency accepts with quotation (Total 40,000, Advance 10,000)
    review = client.post(
        f"/api/admin/bookings/{booking['id']}/review",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "action": "accept",
            "total_amount": 40000,
            "advance_amount": 10000,
            "proposal_notes": "Includes Innova Crysta from Kurnool & 4-star houseboat.",
        },
    )
    assert review.status_code == 200
    assert review.json()["status"] == "awaiting_customer_acceptance"

    # 3. Customer accepts quotation
    decision = client.post(
        f"/api/bookings/{booking['id']}/decision",
        headers={"Authorization": f"Bearer {cust_token}"},
        json={"accept": True, "customer_note": "Looks great!"},
    )
    assert decision.status_code == 200
    assert decision.json()["status"] == "awaiting_payment"

    # 4. Create Razorpay order for advance
    with patch("app.routers.payments.create_razorpay_order") as mock_order:
        mock_order.return_value = {"id": "order_adv_001", "amount": 1000000, "currency": "INR"}
        order_res = client.post(
            "/api/payments/create-order",
            headers={"Authorization": f"Bearer {cust_token}"},
            json={"booking_id": booking["id"]},
        )
    assert order_res.status_code == 200
    assert order_res.json()["amount_inr"] == 10000.0
    assert order_res.json()["payment_type"] == "advance"

    # Tampered signature rejected
    bad_verify = client.post(
        "/api/payments/verify",
        headers={"Authorization": f"Bearer {cust_token}"},
        json={
            "booking_id": booking["id"],
            "razorpay_order_id": "order_adv_001",
            "razorpay_payment_id": "pay_adv_001",
            "razorpay_signature": "tampered_sig",
        },
    )
    assert bad_verify.status_code == 400

    # Valid signature marks advance paid
    good_verify = client.post(
        "/api/payments/verify",
        headers={"Authorization": f"Bearer {cust_token}"},
        json={
            "booking_id": booking["id"],
            "razorpay_order_id": "order_adv_001",
            "razorpay_payment_id": "pay_adv_001",
            "razorpay_signature": _sign_payment("order_adv_001", "pay_adv_001"),
            "method": "upi",
        },
    )
    assert good_verify.status_code == 200
    assert good_verify.json()["status"] == "paid"
    receipt_no = good_verify.json()["receipt_number"]

    b_after_adv = client.get(f"/api/bookings/{booking['id']}", headers={"Authorization": f"Bearer {cust_token}"}).json()
    assert b_after_adv["status"] == "advance_paid"
    assert b_after_adv["payment_status"] == "partial"
    assert b_after_adv["paid_amount"] == 10000.0
    assert b_after_adv["remaining_amount"] == 30000.0

    # Receipt endpoint works
    rcpt = client.get(f"/api/payments/receipt/{receipt_no}", headers={"Authorization": f"Bearer {cust_token}"})
    assert rcpt.status_code == 200
    assert rcpt.json()["amount"] == 10000.0

    # 5. Pay remaining balance via webhook
    with patch("app.routers.payments.create_razorpay_order") as mock_order:
        mock_order.return_value = {"id": "order_bal_002", "amount": 3000000, "currency": "INR"}
        bal_order = client.post(
            "/api/payments/create-order",
            headers={"Authorization": f"Bearer {cust_token}"},
            json={"booking_id": booking["id"], "payment_type": "balance"},
        )
    assert bal_order.status_code == 200
    assert bal_order.json()["amount_inr"] == 30000.0

    webhook_payload = json.dumps(
        {
            "event": "payment.captured",
            "payload": {
                "payment": {
                    "entity": {
                        "id": "pay_bal_002",
                        "order_id": "order_bal_002",
                        "method": "card",
                    }
                }
            },
        }
    ).encode("utf-8")
    wh_res = client.post(
        "/api/payments/webhook",
        content=webhook_payload,
        headers={"X-Razorpay-Signature": _sign_webhook(webhook_payload)},
    )
    assert wh_res.status_code == 200

    b_final = client.get(f"/api/bookings/{booking['id']}", headers={"Authorization": f"Bearer {cust_token}"}).json()
    assert b_final["status"] == "confirmed"
    assert b_final["payment_status"] == "paid"
    assert b_final["remaining_amount"] == 0.0


def test_customized_event_document_upload_and_admin_modules(client: TestClient):
    cust_login = client.post("/api/auth/login", json={"email": "ravi@example.com", "password": "NewPassword123"})
    cust_token = cust_login.json()["access_token"]
    admin_login = client.post("/api/auth/login", json={"email": "admin@onepieceagency.in", "password": "TestAdminPass123!"})
    admin_token = admin_login.json()["access_token"]

    ev = client.post(
        "/api/bookings",
        headers={"Authorization": f"Bearer {cust_token}"},
        json={
            "service_category": "events",
            "booking_type": "customized",
            "sub_category": "Marriage",
            "title": "Kurnool Grand Wedding Reception",
            "form_details": {"guests": 600, "venue": "Kurnool Convention Hall"},
        },
    )
    assert ev.status_code == 201
    assert ev.json()["payment_rule"] == "full_after_approval"
    booking_id = ev.json()["id"]

    # Document upload
    up = client.post(
        f"/api/bookings/{booking_id}/documents",
        headers={"Authorization": f"Bearer {cust_token}"},
        files={"file": ("venue_layout.txt", b"Stage 40x20ft", "text/plain")},
    )
    assert up.status_code == 200
    assert len(up.json()["documents"]) == 1

    # Admin modules check
    dash = client.get("/api/admin/dashboard", headers={"Authorization": f"Bearer {admin_token}"})
    assert dash.status_code == 200
    assert dash.json()["total_revenue"] == 40000.0

    reports = client.get("/api/admin/reports", headers={"Authorization": f"Bearer {admin_token}"})
    assert reports.status_code == 200
    assert reports.json()["total_paid_revenue"] == 40000.0

    manual_msg = client.post(
        "/api/admin/notifications/send",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "booking_id": booking_id,
            "channel": "both",
            "recipient_email": "ravi@example.com",
            "recipient_phone": "9876543210",
            "subject": "Quotation coming soon",
            "message": "We received your venue layout!",
        },
    )
    assert manual_msg.status_code == 200
    assert len(manual_msg.json()) == 2
