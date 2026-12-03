import hashlib
import hmac
import secrets
import razorpay
from fastapi import HTTPException, status
from ...core.config import get_settings


def get_client() -> razorpay.Client:
    settings = get_settings()
    if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Razorpay credentials are not configured.",
        )
    return razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))


def create_order(amount_paise: int, receipt_number: str, notes: dict) -> dict:
    if amount_paise < 100:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Minimum Razorpay order is 100 paise (INR 1).")
    client = get_client()
    try:
        return client.order.create(
            {
                "amount": int(amount_paise),
                "currency": "INR",
                "receipt": receipt_number,
                "notes": notes,
                "payment_capture": 1,
            }
        )
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"Razorpay order creation failed: {exc}") from exc


def fetch_payment(payment_id: str) -> dict:
    client = get_client()
    try:
        return client.payment.fetch(payment_id)
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"Razorpay fetch failed: {exc}") from exc


def verify_signature(order_id: str, payment_id: str, signature: str) -> bool:
    settings = get_settings()
    if not settings.RAZORPAY_KEY_SECRET or not signature:
        return False
    msg = f"{order_id}|{payment_id}".encode("utf-8")
    expected = hmac.new(settings.RAZORPAY_KEY_SECRET.encode("utf-8"), msg, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def verify_webhook_signature(raw_body: bytes, signature: str) -> bool:
    settings = get_settings()
    if not settings.RAZORPAY_WEBHOOK_SECRET or not signature:
        return False
    expected = hmac.new(settings.RAZORPAY_WEBHOOK_SECRET.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def create_refund(payment_id: str, amount_paise: int, notes: dict | None = None) -> dict:
    client = get_client()
    try:
        return client.payment.refund(payment_id, {"amount": int(amount_paise), "notes": notes or {}})
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"Razorpay refund failed: {exc}") from exc


def generate_receipt_number() -> str:
    return f"OPA-RCPT-{secrets.token_hex(4).upper()}"


def generate_invoice_number() -> str:
    return f"OPA-INV-{secrets.token_hex(4).upper()}"
