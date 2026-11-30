from datetime import datetime, timezone
import json
from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy.orm import Session
from ..auth import get_current_user
from ..config import get_settings
from ..database import get_db
from ..models.booking import Booking
from ..models.payment import Payment
from ..models.user import User
from ..notifications import notify_customer_and_agency
from ..payments import (
    create_razorpay_order,
    generate_receipt_number,
    verify_payment_signature,
    verify_webhook_signature,
)
from ..schemas.payment import (
    CreateOrderRequest,
    CreateOrderResponse,
    PaymentResponse,
    VerifyPaymentRequest,
)
from ..services import determine_order_payment_details

router = APIRouter(prefix="/api/payments", tags=["Payments"])


def _apply_successful_payment(
    db: Session,
    *,
    payment: Payment,
    booking: Booking,
    razorpay_payment_id: str,
    razorpay_signature: str | None = None,
    method: str = "",
    raw_payload: dict | None = None,
) -> None:
    if payment.status == "paid":
        return

    payment.razorpay_payment_id = razorpay_payment_id
    if razorpay_signature:
        payment.razorpay_signature = razorpay_signature
    if method:
        payment.method = method
    if raw_payload is not None:
        payment.raw_payload_json = json.dumps(raw_payload)
    payment.status = "paid"
    payment.paid_at = datetime.now(timezone.utc)

    booking.paid_amount = round(booking.paid_amount + payment.amount, 2)
    booking.remaining_amount = round(max(0.0, booking.total_amount - booking.paid_amount), 2)

    if booking.remaining_amount <= 0.01:
        booking.remaining_amount = 0.0
        booking.payment_status = "paid"
        booking.status = "confirmed"
    else:
        booking.payment_status = "partial"
        booking.status = "advance_paid"

    db.commit()
    db.refresh(payment)
    db.refresh(booking)

    customer = booking.user
    notify_customer_and_agency(
        db,
        event_type="payment_successful",
        booking_id=booking.id,
        user_id=booking.user_id,
        customer_email=customer.email if customer else None,
        customer_phone=customer.phone if customer else None,
        customer_subject=f"Payment Receipt {payment.receipt_number} — One Piece Agency",
        customer_message=(
            f"Payment Received! Receipt: {payment.receipt_number}\n"
            f"Booking: {booking.booking_code} ({booking.title})\n"
            f"Paid Now: INR {payment.amount:,.2f} ({payment.payment_type})\n"
            f"Remaining Balance: INR {booking.remaining_amount:,.2f}\n"
            f"Booking Status: {booking.status.replace('_', ' ').title()}"
        ),
        notify_customer_email=True,
        notify_customer_whatsapp=True,
        agency_subject=f"Payment Received {payment.receipt_number} ({booking.booking_code})",
        agency_message=(
            f"PAYMENT SUCCESSFUL: INR {payment.amount:,.2f}\n"
            f"Receipt: {payment.receipt_number} | Booking: {booking.booking_code}\n"
            f"Customer: {customer.name if customer else ''} ({customer.phone if customer else ''})\n"
            f"Balance Due: INR {booking.remaining_amount:,.2f}"
        ),
        notify_agency_email=True,
        notify_agency_whatsapp=True,
    )

    if booking.status in ("confirmed", "advance_paid"):
        notify_customer_and_agency(
            db,
            event_type="booking_confirmed",
            booking_id=booking.id,
            user_id=booking.user_id,
            customer_email=customer.email if customer else None,
            customer_phone=customer.phone if customer else None,
            customer_subject=f"Booking Confirmed ({booking.booking_code}) — One Piece Agency",
            customer_message=(
                f"Congratulations {customer.name if customer else ''}! Your booking {booking.booking_code} "
                f"for {booking.title} is now {booking.status.replace('_', ' ').upper()}.\n"
                "Our Kurnool team will coordinate everything seamlessly. Run Last Win First!"
            ),
            notify_customer_email=True,
            notify_customer_whatsapp=True,
            agency_subject=f"Booking Confirmed: {booking.booking_code}",
            agency_message=f"Booking {booking.booking_code} is now {booking.status.upper()} after verified Razorpay payment.",
            notify_agency_email=True,
            notify_agency_whatsapp=True,
        )


@router.post("/create-order", response_model=CreateOrderResponse)
def create_payment_order(
    payload: CreateOrderRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == payload.booking_id).first()
    if not booking or (booking.user_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    amount_inr, payment_type = determine_order_payment_details(booking, payload.payment_type)
    receipt_number = generate_receipt_number()
    order = create_razorpay_order(
        amount_inr=amount_inr,
        receipt_number=receipt_number,
        notes={
            "booking_id": str(booking.id),
            "booking_code": booking.booking_code,
            "payment_type": payment_type,
            "customer_email": current_user.email,
        },
    )

    payment = Payment(
        booking_id=booking.id,
        user_id=booking.user_id,
        razorpay_order_id=order["id"],
        amount=amount_inr,
        currency="INR",
        payment_type=payment_type,
        status="created",
        receipt_number=receipt_number,
        raw_payload_json=json.dumps(order),
    )
    db.add(payment)
    db.commit()

    settings = get_settings()
    return CreateOrderResponse(
        order_id=order["id"],
        amount_paise=int(order["amount"]),
        amount_inr=amount_inr,
        currency="INR",
        key_id=settings.RAZORPAY_KEY_ID,
        payment_type=payment_type,
        receipt_number=receipt_number,
        booking_code=booking.booking_code,
        customer_name=current_user.name,
        customer_email=current_user.email,
        customer_phone=current_user.phone,
    )


@router.post("/verify", response_model=PaymentResponse)
def verify_payment(
    payload: VerifyPaymentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == payload.booking_id).first()
    if not booking or (booking.user_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    payment = (
        db.query(Payment)
        .filter(
            Payment.booking_id == booking.id,
            Payment.razorpay_order_id == payload.razorpay_order_id,
        )
        .first()
    )
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment order not found.")

    if not verify_payment_signature(
        payload.razorpay_order_id,
        payload.razorpay_payment_id,
        payload.razorpay_signature,
    ):
        payment.status = "failed"
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Razorpay payment signature verification failed.",
        )

    _apply_successful_payment(
        db,
        payment=payment,
        booking=booking,
        razorpay_payment_id=payload.razorpay_payment_id,
        razorpay_signature=payload.razorpay_signature,
        method=payload.method,
    )
    return PaymentResponse.model_validate(payment)


@router.post("/webhook")
async def razorpay_webhook(
    request: Request,
    x_razorpay_signature: str = Header(default=""),
    db: Session = Depends(get_db),
):
    raw_body = await request.body()
    if not verify_webhook_signature(raw_body, x_razorpay_signature):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid Razorpay webhook signature.")

    event = json.loads(raw_body.decode("utf-8"))
    event_name = event.get("event", "")
    payload = event.get("payload", {})

    if event_name == "payment.captured":
        entity = payload.get("payment", {}).get("entity", {})
        order_id = entity.get("order_id")
        payment_id = entity.get("id")
        method = entity.get("method", "")
        payment = db.query(Payment).filter(Payment.razorpay_order_id == order_id).first()
        if payment and payment.booking:
            _apply_successful_payment(
                db,
                payment=payment,
                booking=payment.booking,
                razorpay_payment_id=payment_id,
                method=method,
                raw_payload=event,
            )

    elif event_name == "payment.failed":
        entity = payload.get("payment", {}).get("entity", {})
        order_id = entity.get("order_id")
        payment = db.query(Payment).filter(Payment.razorpay_order_id == order_id).first()
        if payment and payment.status != "paid":
            payment.status = "failed"
            payment.raw_payload_json = json.dumps(event)
            db.commit()

    elif event_name in ("refund.processed", "refund.created"):
        entity = payload.get("refund", {}).get("entity", {})
        payment_id = entity.get("payment_id")
        refund_id = entity.get("id")
        refund_inr = round((entity.get("amount", 0) or 0) / 100.0, 2)
        payment = db.query(Payment).filter(Payment.razorpay_payment_id == payment_id).first()
        if payment:
            payment.refund_id = refund_id
            payment.refund_amount = refund_inr
            payment.status = "refunded" if event_name == "refund.processed" else "refund_pending"
            if event_name == "refund.processed" and payment.booking:
                payment.booking.payment_status = "refunded"
            db.commit()

    return {"received": True, "event": event_name}


@router.get("/booking/{booking_id}", response_model=list[PaymentResponse])
def list_booking_payments(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking or (booking.user_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")
    payments = (
        db.query(Payment)
        .filter(Payment.booking_id == booking_id)
        .order_by(Payment.created_at.desc())
        .all()
    )
    return [PaymentResponse.model_validate(p) for p in payments]


@router.get("/receipt/{receipt_number}")
def get_payment_receipt(
    receipt_number: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    payment = db.query(Payment).filter(Payment.receipt_number == receipt_number).first()
    if not payment or (payment.user_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Receipt not found.")
    booking = payment.booking
    customer = payment.user
    return {
        "agency": {
            "name": "ONE PIECE AGENCY",
            "tagline": "RUN LAST WIN FIRST",
            "location": "Kurnool, Andhra Pradesh - 518001",
            "phones": ["+91 9581397831", "+91 7337475787"],
        },
        "receipt_number": payment.receipt_number,
        "status": payment.status,
        "amount": payment.amount,
        "currency": payment.currency,
        "payment_type": payment.payment_type,
        "method": payment.method,
        "razorpay_order_id": payment.razorpay_order_id,
        "razorpay_payment_id": payment.razorpay_payment_id,
        "paid_at": payment.paid_at,
        "booking": {
            "booking_code": booking.booking_code,
            "title": booking.title,
            "service_category": booking.service_category,
            "booking_type": booking.booking_type,
            "total_amount": booking.total_amount,
            "paid_amount": booking.paid_amount,
            "remaining_amount": booking.remaining_amount,
        },
        "customer": {
            "name": customer.name,
            "email": customer.email,
            "phone": customer.phone,
            "city": customer.city,
        },
    }
