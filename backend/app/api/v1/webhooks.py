import json
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response, status
from sqlalchemy.orm import Session
from ...core.config import get_settings
from ...core.security import utcnow
from ...db.session import get_db
from ...integrations.razorpay.client import verify_webhook_signature
from ...integrations.whatsapp.cloud_api import WhatsAppCloudService
from ...models import Notification, Payment, PaymentWebhookEvent, Refund
from .payments import apply_captured_payment

router = APIRouter(prefix="/webhooks", tags=["Webhooks"])


@router.post("/razorpay")
async def razorpay_webhook(
    request: Request,
    x_razorpay_signature: str = Header(default=""),
    x_razorpay_event_id: str = Header(default=""),
    db: Session = Depends(get_db),
):
    raw_body = await request.body()
    if not verify_webhook_signature(raw_body, x_razorpay_signature):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid Razorpay webhook signature.")

    event = json.loads(raw_body.decode("utf-8"))
    event_type = event.get("event", "unknown")
    event_id = x_razorpay_event_id or event.get("id") or f"{event_type}:{hash(raw_body)}"

    existing_evt = db.query(PaymentWebhookEvent).filter(PaymentWebhookEvent.event_id == event_id).first()
    if existing_evt:
        return {"received": True, "duplicate": True, "event_id": event_id}

    evt_row = PaymentWebhookEvent(
        provider="razorpay",
        event_id=event_id,
        event_type=event_type,
        signature_valid=True,
        payload_json=event,
    )
    db.add(evt_row)
    db.flush()

    payload = event.get("payload", {})
    if event_type == "payment.captured":
        ent = payload.get("payment", {}).get("entity", {})
        payment = db.query(Payment).filter(Payment.razorpay_order_id == ent.get("order_id")).first()
        if payment:
            apply_captured_payment(
                db,
                payment=payment,
                razorpay_payment_id=ent.get("id", ""),
                method=ent.get("method", ""),
                raw_payload=event,
            )
    elif event_type == "payment.failed":
        ent = payload.get("payment", {}).get("entity", {})
        payment = db.query(Payment).filter(Payment.razorpay_order_id == ent.get("order_id")).first()
        if payment and payment.status == "CREATED":
            payment.status = "FAILED"
            payment.raw_payload_json = event
    elif event_type in ("refund.processed", "refund.created"):
        ent = payload.get("refund", {}).get("entity", {})
        payment = db.query(Payment).filter(Payment.razorpay_payment_id == ent.get("payment_id")).first()
        refund_id = ent.get("id", "")
        refund_paise = int(ent.get("amount", 0) or 0)
        if payment and refund_id and refund_paise > 0:
            if not db.query(Refund).filter(Refund.razorpay_refund_id == refund_id).first():
                db.add(
                    Refund(
                        payment_id=payment.id,
                        booking_id=payment.booking_id,
                        razorpay_refund_id=refund_id,
                        amount_paise=refund_paise,
                        reason="Webhook reconciliation",
                        status="PROCESSED" if event_type == "refund.processed" else "PENDING",
                    )
                )
                payment.refunded_paise = min(payment.amount_paise, payment.refunded_paise + refund_paise)
                payment.status = "REFUNDED" if payment.refunded_paise >= payment.amount_paise else "PARTIALLY_REFUNDED"
                if payment.booking and payment.refunded_paise >= payment.amount_paise:
                    payment.booking.payment_status = "REFUNDED"

    evt_row.processed_at = utcnow()
    db.commit()
    return {"received": True, "event_id": event_id, "event_type": event_type}


@router.get("/whatsapp")
def verify_whatsapp_webhook(
    hub_mode: str = Query(default="", alias="hub.mode"),
    hub_verify_token: str = Query(default="", alias="hub.verify_token"),
    hub_challenge: str = Query(default="", alias="hub.challenge"),
):
    settings = get_settings()
    if hub_mode == "subscribe" and hub_verify_token == settings.WHATSAPP_VERIFY_TOKEN:
        return Response(content=hub_challenge, media_type="text/plain")
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid WhatsApp verify token.")


@router.post("/whatsapp")
async def whatsapp_webhook(
    request: Request,
    x_hub_signature_256: str = Header(default=""),
    db: Session = Depends(get_db),
):
    raw_body = await request.body()
    settings = get_settings()
    if settings.META_APP_SECRET and not WhatsAppCloudService.verify_webhook_signature(raw_body, x_hub_signature_256):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid Meta webhook signature.")

    data = json.loads(raw_body.decode("utf-8"))
    for entry in data.get("entry", []):
        for change in entry.get("changes", []):
            for st in change.get("value", {}).get("statuses", []):
                wamid = st.get("id")
                status_str = (st.get("status") or "").upper()
                if wamid and status_str in ("SENT", "DELIVERED", "READ", "FAILED"):
                    notif = db.query(Notification).filter(Notification.provider_message_id == wamid).first()
                    if notif:
                        notif.status = status_str
    db.commit()
    return {"received": True}
