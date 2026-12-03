import secrets
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session
from ...core.config import get_settings
from ...core.security import get_current_user, require_verified_user, utcnow
from ...db.session import get_db
from ...integrations.razorpay.client import (
    create_order,
    generate_invoice_number,
    generate_receipt_number,
    verify_signature,
)
from ...models import Booking, Invoice, Payment, SystemSetting
from ...schemas.v1 import CreatePaymentOrderIn, VerifyPaymentIn
from ...services.booking_engine import compute_booking_due_paise, transition_booking
from ...tasks.notifications import dispatch_event_notifications
from ...templates.pdf.documents import build_invoice_pdf

router = APIRouter(tags=["Payments & Invoices"])


def apply_captured_payment(
    db: Session,
    *,
    payment: Payment,
    razorpay_payment_id: str,
    razorpay_signature: str | None = None,
    method: str = "",
    raw_payload: dict | None = None,
) -> Invoice:
    if payment.status == "CAPTURED":
        existing_inv = db.query(Invoice).filter(Invoice.payment_id == payment.id).first()
        if existing_inv:
            return existing_inv

    booking = payment.booking
    payment.razorpay_payment_id = razorpay_payment_id
    if razorpay_signature:
        payment.razorpay_signature = razorpay_signature
    if method:
        payment.method = method
    if raw_payload is not None:
        payment.raw_payload_json = raw_payload
    payment.status = "CAPTURED"
    payment.paid_at = utcnow()

    booking.paid_amount_paise += payment.amount_paise
    booking.remaining_amount_paise = max(0, booking.quoted_amount_paise - booking.paid_amount_paise)

    if booking.remaining_amount_paise == 0:
        booking.payment_status = "PAID"
        if booking.booking_status in ("REQUEST_SUBMITTED", "UNDER_REVIEW", "CUSTOMER_ACCEPTED", "PAYMENT_PENDING", "ADVANCE_PAID"):
            transition_booking(db, booking, "CONFIRMED", booking.customer_id, note=f"Full payment verified ({payment.receipt_number})")
    else:
        booking.payment_status = "PARTIAL"
        if booking.booking_status in ("CUSTOMER_ACCEPTED", "PAYMENT_PENDING"):
            transition_booking(db, booking, "ADVANCE_PAID", booking.customer_id, note=f"Advance payment verified ({payment.receipt_number})")

    gst_setting = db.query(SystemSetting).filter(SystemSetting.key == "gstin").first()
    gstin = gst_setting.value.strip() if gst_setting and gst_setting.value else ""

    invoice = Invoice(
        invoice_number=generate_invoice_number(),
        booking_id=booking.id,
        payment_id=payment.id,
        subtotal_paise=max(0, booking.quoted_amount_paise - booking.tax_paise + booking.discount_paise),
        tax_paise=booking.tax_paise if gstin else 0,
        discount_paise=booking.discount_paise,
        total_paise=booking.quoted_amount_paise,
        gstin=gstin,
    )
    db.add(invoice)
    db.commit()
    db.refresh(payment)
    db.refresh(booking)
    db.refresh(invoice)

    customer = booking.user
    dispatch_event_notifications(
        db,
        event_type="payment_success",
        booking_id=booking.id,
        user_id=booking.customer_id,
        customer_email=customer.email if customer else None,
        customer_phone=customer.phone if customer else None,
        customer_whatsapp_opt_in=customer.whatsapp_opt_in if customer else True,
        customer_subject=f"Payment Receipt {payment.receipt_number} — One Piece Agency",
        customer_message=(
            f"Payment of INR {payment.amount_paise / 100:,.2f} verified!\n"
            f"Receipt: {payment.receipt_number} | Invoice: {invoice.invoice_number}\n"
            f"Booking: {booking.reference_code} | Remaining Balance: INR {booking.remaining_amount_paise / 100:,.2f}"
        ),
        agency_subject=f"Payment Captured: {payment.receipt_number} ({booking.reference_code})",
        agency_message=(
            f"Razorpay payment captured: INR {payment.amount_paise / 100:,.2f}\n"
            f"Booking: {booking.reference_code} | Status: {booking.booking_status}"
        ),
        dedup_scope=f"pay_{payment.id}",
    )
    return invoice


@router.post("/payments/create-order")
def create_payment_order(
    payload: CreatePaymentOrderIn,
    current_user=Depends(require_verified_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == payload.booking_id).first()
    if not booking or (booking.customer_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    amount_paise, pay_type = compute_booking_due_paise(booking, payload.payment_type)

    # Idempotency: reuse open order for exact same booking + amount + type if present
    existing = (
        db.query(Payment)
        .filter(
            Payment.booking_id == booking.id,
            Payment.amount_paise == amount_paise,
            Payment.payment_type == pay_type,
            Payment.status == "CREATED",
        )
        .first()
    )
    settings = get_settings()
    if existing:
        return {
            "order_id": existing.razorpay_order_id,
            "amount_paise": existing.amount_paise,
            "currency": existing.currency,
            "key_id": settings.RAZORPAY_KEY_ID,
            "payment_type": existing.payment_type,
            "receipt_number": existing.receipt_number,
            "booking_reference": booking.reference_code,
        }

    receipt = generate_receipt_number()
    idem_key = f"{booking.id}:{pay_type}:{amount_paise}:{secrets.token_hex(6)}"
    order = create_order(
        amount_paise=amount_paise,
        receipt_number=receipt,
        notes={
            "booking_id": str(booking.id),
            "reference_code": booking.reference_code,
            "payment_type": pay_type,
        },
    )

    payment = Payment(
        booking_id=booking.id,
        user_id=booking.customer_id,
        idempotency_key=idem_key,
        razorpay_order_id=order["id"],
        amount_paise=int(order["amount"]),
        currency=order.get("currency", "INR"),
        payment_type=pay_type,
        status="CREATED",
        receipt_number=receipt,
        raw_payload_json=order,
    )
    db.add(payment)
    db.commit()

    return {
        "order_id": payment.razorpay_order_id,
        "amount_paise": payment.amount_paise,
        "currency": payment.currency,
        "key_id": settings.RAZORPAY_KEY_ID,
        "payment_type": payment.payment_type,
        "receipt_number": payment.receipt_number,
        "booking_reference": booking.reference_code,
        "customer": {"name": current_user.name, "email": current_user.email, "phone": current_user.phone},
    }


@router.post("/payments/verify")
def verify_payment(
    payload: VerifyPaymentIn,
    current_user=Depends(require_verified_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == payload.booking_id).first()
    if not booking or (booking.customer_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    payment = (
        db.query(Payment)
        .filter(Payment.booking_id == booking.id, Payment.razorpay_order_id == payload.razorpay_order_id)
        .first()
    )
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment order not found.")

    if not verify_signature(payload.razorpay_order_id, payload.razorpay_payment_id, payload.razorpay_signature):
        if payment.status == "CREATED":
            payment.status = "FAILED"
            db.commit()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid Razorpay payment signature.")

    invoice = apply_captured_payment(
        db,
        payment=payment,
        razorpay_payment_id=payload.razorpay_payment_id,
        razorpay_signature=payload.razorpay_signature,
        method=payload.method,
    )
    return {
        "payment_id": payment.id,
        "receipt_number": payment.receipt_number,
        "invoice_id": invoice.id,
        "invoice_number": invoice.invoice_number,
        "status": payment.status,
        "amount_paise": payment.amount_paise,
        "booking_status": booking.booking_status,
        "remaining_amount_paise": booking.remaining_amount_paise,
    }


@router.get("/payments/history")
def payment_history(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Payment).filter(Payment.user_id == current_user.id).order_by(Payment.created_at.desc()).all()
    return [
        {
            "id": p.id,
            "booking_id": p.booking_id,
            "booking_reference": p.booking.reference_code if p.booking else "",
            "receipt_number": p.receipt_number,
            "razorpay_order_id": p.razorpay_order_id,
            "razorpay_payment_id": p.razorpay_payment_id,
            "amount_paise": p.amount_paise,
            "refunded_paise": p.refunded_paise,
            "payment_type": p.payment_type,
            "method": p.method,
            "status": p.status,
            "paid_at": p.paid_at,
            "created_at": p.created_at,
        }
        for p in rows
    ]


@router.get("/invoices")
def list_my_invoices(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(Invoice)
        .join(Booking, Invoice.booking_id == Booking.id)
        .filter(Booking.customer_id == current_user.id)
        .order_by(Invoice.issued_at.desc())
        .all()
    )
    return [
        {
            "id": inv.id,
            "invoice_number": inv.invoice_number,
            "booking_id": inv.booking_id,
            "booking_reference": inv.booking.reference_code,
            "total_paise": inv.total_paise,
            "gstin": inv.gstin,
            "issued_at": inv.issued_at,
        }
        for inv in rows
    ]


@router.get("/invoices/{invoice_id}/download")
def download_invoice_pdf(
    invoice_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not inv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invoice not found.")
    if inv.booking.customer_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Unauthorized.")
    pdf_bytes = build_invoice_pdf(invoice=inv, booking=inv.booking, customer=inv.booking.user, gstin=inv.gstin)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{inv.invoice_number}.pdf"'},
    )
