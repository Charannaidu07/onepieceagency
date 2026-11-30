import hashlib
import hmac
import secrets
import razorpay
from fastapi import HTTPException, status
from ..config import get_settings


def get_razorpay_client() -> razorpay.Client:
    settings = get_settings()
    if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Razorpay is not configured on the server (set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET).",
        )
    return razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))


def create_razorpay_order(amount_inr: float, receipt_number: str, notes: dict) -> dict:
    client = get_razorpay_client()
    amount_paise = int(round(amount_inr * 100))
    if amount_paise < 100:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Minimum payable amount is INR 1.00.",
        )
    try:
        return client.order.create(
            {
                "amount": amount_paise,
                "currency": "INR",
                "receipt": receipt_number,
                "notes": notes,
                "payment_capture": 1,
            }
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to create Razorpay order: {exc}",
        ) from exc


def verify_payment_signature(order_id: str, payment_id: str, signature: str) -> bool:
    settings = get_settings()
    if not settings.RAZORPAY_KEY_SECRET:
        return False
    message = f"{order_id}|{payment_id}".encode("utf-8")
    expected = hmac.new(
        settings.RAZORPAY_KEY_SECRET.encode("utf-8"),
        message,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, signature)


def verify_webhook_signature(raw_body: bytes, signature: str) -> bool:
    settings = get_settings()
    if not settings.RAZORPAY_WEBHOOK_SECRET or not signature:
        return False
    expected = hmac.new(
        settings.RAZORPAY_WEBHOOK_SECRET.encode("utf-8"),
        raw_body,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, signature)


def initiate_razorpay_refund(payment_id: str, amount_inr: float) -> dict:
    client = get_razorpay_client()
    amount_paise = int(round(amount_inr * 100))
    try:
        return client.payment.refund(payment_id, {"amount": amount_paise})
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Razorpay refund failed: {exc}",
        ) from exc


def generate_receipt_number() -> str:
    return f"RCPT-{secrets.token_hex(4).upper()}"
