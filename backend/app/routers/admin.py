from datetime import datetime, timezone
import json
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from ..auth import require_admin
from ..database import get_db
from ..models.booking import Booking
from ..models.notification import NotificationLog
from ..models.package import AgencySetting, ServicePackage
from ..models.payment import Payment
from ..models.user import User
from ..notifications import dispatch_email, dispatch_whatsapp, notify_customer_and_agency
from ..payments import initiate_razorpay_refund
from ..schemas.admin import (
    ManualNotificationRequest,
    NotificationLogResponse,
    PackageCreateUpdate,
    PackageResponse,
    SettingUpdateItem,
)
from ..schemas.booking import AgencyReviewRequest, BookingResponse
from ..schemas.payment import PaymentResponse, RefundRequest
from .bookings import serialize_booking
from .catalog import serialize_package

router = APIRouter(prefix="/api/admin", tags=["Admin"])


@router.get("/dashboard")
def admin_dashboard_stats(
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    bookings = db.query(Booking).all()
    payments = db.query(Payment).filter(Payment.status == "paid").all()
    customers_count = db.query(User).filter(User.role == "customer").count()

    total_revenue = round(sum(p.amount for p in payments), 2)
    pending_requests = sum(
        1
        for b in bookings
        if b.status in ("pending_agency_review", "changes_requested", "awaiting_customer_acceptance")
    )
    pending_payments = round(sum(b.remaining_amount for b in bookings if b.status not in ("rejected", "cancelled")), 2)

    by_category = {"tickets": 0, "tours": 0, "events": 0, "logistics": 0}
    for b in bookings:
        if b.service_category in by_category:
            by_category[b.service_category] += 1

    return {
        "total_bookings": len(bookings),
        "total_customers": customers_count,
        "total_revenue": total_revenue,
        "pending_requests": pending_requests,
        "pending_payments_amount": pending_payments,
        "by_category": by_category,
    }


@router.get("/bookings", response_model=list[BookingResponse])
def admin_list_bookings(
    category: str | None = Query(default=None),
    status_filter: str | None = Query(default=None),
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(Booking)
    if category:
        query = query.filter(Booking.service_category == category)
    if status_filter:
        query = query.filter(Booking.status == status_filter)
    bookings = query.order_by(Booking.created_at.desc()).all()
    return [serialize_booking(b) for b in bookings]


@router.get("/bookings/{booking_id}")
def admin_booking_detail(
    booking_id: int,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")
    payments = (
        db.query(Payment)
        .filter(Payment.booking_id == booking.id)
        .order_by(Payment.created_at.desc())
        .all()
    )
    logs = (
        db.query(NotificationLog)
        .filter(NotificationLog.booking_id == booking.id)
        .order_by(NotificationLog.created_at.desc())
        .all()
    )
    return {
        "booking": serialize_booking(booking),
        "payments": [PaymentResponse.model_validate(p) for p in payments],
        "notifications": [NotificationLogResponse.model_validate(n) for n in logs],
    }


@router.post("/bookings/{booking_id}/review", response_model=BookingResponse)
def admin_review_booking(
    booking_id: int,
    payload: AgencyReviewRequest,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    customer = booking.user
    booking.agency_reviewed_at = datetime.now(timezone.utc)

    if payload.action == "accept":
        if payload.total_amount is not None:
            booking.total_amount = float(payload.total_amount)
        if booking.total_amount <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Please specify a valid total_amount (> 0) when accepting.",
            )

        if booking.payment_rule == "advance":
            if payload.advance_amount is not None:
                booking.advance_amount = float(payload.advance_amount)
            elif booking.advance_amount <= 0:
                booking.advance_amount = round(booking.total_amount * 0.3, 2)
        else:
            booking.advance_amount = 0.0

        booking.remaining_amount = round(max(0.0, booking.total_amount - booking.paid_amount), 2)
        booking.agency_proposal_notes = payload.proposal_notes.strip()
        booking.rejection_reason = ""

        # Customized bookings wait for customer confirmation; fixed booking forms go straight to payment
        if booking.booking_type == "customized":
            booking.status = "awaiting_customer_acceptance"
        else:
            booking.status = "awaiting_payment"

        db.commit()
        db.refresh(booking)

        due_text = (
            f"Advance due after confirmation: INR {booking.advance_amount:,.2f} (Total: INR {booking.total_amount:,.2f})"
            if booking.payment_rule == "advance"
            else f"Total payable: INR {booking.total_amount:,.2f}"
        )
        notify_customer_and_agency(
            db,
            event_type="agency_accepted",
            booking_id=booking.id,
            user_id=booking.user_id,
            customer_email=customer.email if customer else None,
            customer_phone=customer.phone if customer else None,
            customer_subject=f"Request Accepted ({booking.booking_code}) — One Piece Agency",
            customer_message=(
                f"Good news {customer.name if customer else ''}! One Piece Agency accepted your request {booking.booking_code}.\n"
                f"Proposal: {booking.agency_proposal_notes or 'Standard package terms'}\n"
                f"{due_text}\n"
                "Log in to your Customer Dashboard at https://onepieceagency.in to confirm & pay via Razorpay."
            ),
            notify_customer_email=True,
            notify_customer_whatsapp=True,
        )

    elif payload.action == "reject":
        booking.status = "rejected"
        booking.rejection_reason = payload.rejection_reason.strip() or "Request declined by agency."
        db.commit()
        db.refresh(booking)

        notify_customer_and_agency(
            db,
            event_type="agency_rejected",
            booking_id=booking.id,
            user_id=booking.user_id,
            customer_email=customer.email if customer else None,
            customer_phone=customer.phone if customer else None,
            customer_subject=f"Booking Update ({booking.booking_code}) — One Piece Agency",
            customer_message=(
                f"Hello {customer.name if customer else ''},\n"
                f"Unfortunately, your request {booking.booking_code} could not be accommodated.\n"
                f"Reason: {booking.rejection_reason}\n"
                "Please reach out to +91 9581397831 / +91 7337475787 for alternatives."
            ),
            notify_customer_email=True,
            notify_customer_whatsapp=True,
        )

    else:  # request_changes
        booking.status = "changes_requested"
        booking.agency_proposal_notes = payload.proposal_notes.strip()
        db.commit()
        db.refresh(booking)

        notify_customer_and_agency(
            db,
            event_type="agency_requested_changes",
            booking_id=booking.id,
            user_id=booking.user_id,
            customer_email=customer.email if customer else None,
            customer_phone=customer.phone if customer else None,
            customer_subject=f"Details Needed ({booking.booking_code}) — One Piece Agency",
            customer_message=(
                f"Hello {customer.name if customer else ''},\n"
                f"One Piece Agency requested minor updates on {booking.booking_code}:\n"
                f"{booking.agency_proposal_notes}"
            ),
            notify_customer_email=True,
            notify_customer_whatsapp=True,
        )

    return serialize_booking(booking)


@router.get("/customers")
def admin_list_customers(
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    users = db.query(User).filter(User.role == "customer").order_by(User.created_at.desc()).all()
    result = []
    for u in users:
        total_spent = sum(p.amount for p in u.payments if p.status == "paid")
        result.append(
            {
                "id": u.id,
                "name": u.name,
                "phone": u.phone,
                "email": u.email,
                "city": u.city,
                "auth_provider": u.auth_provider,
                "is_verified": u.is_verified,
                "bookings_count": len(u.bookings),
                "total_spent": round(total_spent, 2),
                "created_at": u.created_at,
                "bookings": [
                    {
                        "id": b.id,
                        "booking_code": b.booking_code,
                        "service_category": b.service_category,
                        "title": b.title,
                        "status": b.status,
                        "total_amount": b.total_amount,
                        "paid_amount": b.paid_amount,
                    }
                    for b in u.bookings
                ],
            }
        )
    return result


@router.get("/payments", response_model=list[PaymentResponse])
def admin_list_payments(
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    payments = db.query(Payment).order_by(Payment.created_at.desc()).all()
    return [PaymentResponse.model_validate(p) for p in payments]


@router.post("/payments/{payment_id}/refund", response_model=PaymentResponse)
def admin_refund_payment(
    payment_id: int,
    payload: RefundRequest,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    payment = db.query(Payment).filter(Payment.id == payment_id).first()
    if not payment or payment.status != "paid" or not payment.razorpay_payment_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only paid Razorpay payments can be refunded.")

    refund_inr = float(payload.refund_amount or payment.amount)
    refund_resp = initiate_razorpay_refund(payment.razorpay_payment_id, refund_inr)
    payment.refund_id = refund_resp.get("id")
    payment.refund_amount = refund_inr
    payment.status = "refunded"
    if payment.booking:
        payment.booking.payment_status = "refunded"
        payment.booking.status = "cancelled"
    db.commit()
    db.refresh(payment)
    return PaymentResponse.model_validate(payment)


@router.get("/notifications", response_model=list[NotificationLogResponse])
def admin_list_notifications(
    limit: int = Query(default=100, le=500),
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    logs = db.query(NotificationLog).order_by(NotificationLog.created_at.desc()).limit(limit).all()
    return [NotificationLogResponse.model_validate(n) for n in logs]


@router.post("/notifications/send", response_model=list[NotificationLogResponse])
def admin_manual_notification(
    payload: ManualNotificationRequest,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    email = payload.recipient_email.strip()
    phone = payload.recipient_phone.strip()

    if payload.user_id:
        user = db.query(User).filter(User.id == payload.user_id).first()
        if user:
            email = email or user.email
            phone = phone or user.phone

    logs = []
    if payload.channel in ("email", "both"):
        logs.append(
            dispatch_email(
                db,
                booking_id=payload.booking_id,
                user_id=payload.user_id,
                event_type="manual_admin_message",
                recipient_type="customer",
                to_email=email,
                subject=payload.subject,
                message=payload.message,
            )
        )
    if payload.channel in ("whatsapp", "both"):
        logs.append(
            dispatch_whatsapp(
                db,
                booking_id=payload.booking_id,
                user_id=payload.user_id,
                event_type="manual_admin_message",
                recipient_type="customer",
                to_phone=phone,
                message=payload.message,
            )
        )
    return [NotificationLogResponse.model_validate(n) for n in logs]


@router.post("/notifications/remind-pending/{booking_id}", response_model=list[NotificationLogResponse])
def admin_remind_payment_pending(
    booking_id: int,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking or booking.remaining_amount <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No pending balance on this booking.")
    customer = booking.user
    logs = notify_customer_and_agency(
        db,
        event_type="payment_pending",
        booking_id=booking.id,
        user_id=booking.user_id,
        customer_email=customer.email if customer else None,
        customer_phone=customer.phone if customer else None,
        customer_subject=f"Payment Reminder ({booking.booking_code}) — One Piece Agency",
        customer_message=(
            f"Reminder: INR {booking.remaining_amount:,.2f} is pending on your booking {booking.booking_code} "
            f"({booking.title}). Complete payment securely via Razorpay in your dashboard."
        ),
        notify_customer_email=True,
        notify_customer_whatsapp=True,
        agency_subject=f"Payment Pending Reminder Sent ({booking.booking_code})",
        agency_message=f"Payment pending reminder dispatched for {booking.booking_code} (Due: INR {booking.remaining_amount:,.2f}).",
        notify_agency_email=True,
        notify_agency_whatsapp=False,
    )
    return [NotificationLogResponse.model_validate(n) for n in logs]


@router.get("/reports")
def admin_revenue_reports(
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    payments = db.query(Payment).filter(Payment.status == "paid").all()
    daily: dict[str, float] = {}
    monthly: dict[str, float] = {}
    yearly: dict[str, float] = {}

    for p in payments:
        dt = p.paid_at or p.created_at
        d_key = dt.strftime("%Y-%m-%d")
        m_key = dt.strftime("%Y-%m")
        y_key = dt.strftime("%Y")
        daily[d_key] = round(daily.get(d_key, 0.0) + p.amount, 2)
        monthly[m_key] = round(monthly.get(m_key, 0.0) + p.amount, 2)
        yearly[y_key] = round(yearly.get(y_key, 0.0) + p.amount, 2)

    return {
        "total_paid_revenue": round(sum(p.amount for p in payments), 2),
        "total_transactions": len(payments),
        "daily": [{"period": k, "revenue": v} for k, v in sorted(daily.items(), reverse=True)],
        "monthly": [{"period": k, "revenue": v} for k, v in sorted(monthly.items(), reverse=True)],
        "yearly": [{"period": k, "revenue": v} for k, v in sorted(yearly.items(), reverse=True)],
    }


@router.get("/packages", response_model=list[PackageResponse])
def admin_list_all_packages(
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    items = db.query(ServicePackage).order_by(ServicePackage.id.asc()).all()
    return [serialize_package(p) for p in items]


@router.post("/packages", response_model=PackageResponse, status_code=status.HTTP_201_CREATED)
def admin_create_package(
    payload: PackageCreateUpdate,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    pkg = ServicePackage(
        category=payload.category,
        sub_category=payload.sub_category,
        title=payload.title,
        description=payload.description,
        price=payload.price,
        advance_amount=payload.advance_amount,
        duration_or_unit=payload.duration_or_unit,
        highlights_json=json.dumps(payload.highlights),
        is_customizable=payload.is_customizable,
        is_active=payload.is_active,
    )
    db.add(pkg)
    db.commit()
    db.refresh(pkg)
    return serialize_package(pkg)


@router.put("/packages/{package_id}", response_model=PackageResponse)
def admin_update_package(
    package_id: int,
    payload: PackageCreateUpdate,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    pkg = db.query(ServicePackage).filter(ServicePackage.id == package_id).first()
    if not pkg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Package not found.")
    pkg.category = payload.category
    pkg.sub_category = payload.sub_category
    pkg.title = payload.title
    pkg.description = payload.description
    pkg.price = payload.price
    pkg.advance_amount = payload.advance_amount
    pkg.duration_or_unit = payload.duration_or_unit
    pkg.highlights_json = json.dumps(payload.highlights)
    pkg.is_customizable = payload.is_customizable
    pkg.is_active = payload.is_active
    db.commit()
    db.refresh(pkg)
    return serialize_package(pkg)


@router.get("/settings")
def admin_get_settings(
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rows = db.query(AgencySetting).order_by(AgencySetting.key.asc()).all()
    return [{"key": r.key, "value": r.value, "description": r.description, "updated_at": r.updated_at} for r in rows]


@router.put("/settings")
def admin_update_settings(
    items: list[SettingUpdateItem],
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    for item in items:
        row = db.query(AgencySetting).filter(AgencySetting.key == item.key).first()
        if row:
            row.value = item.value
            if item.description is not None:
                row.description = item.description
        else:
            db.add(
                AgencySetting(
                    key=item.key,
                    value=item.value,
                    description=item.description or "",
                )
            )
    db.commit()
    return {"updated": len(items)}
