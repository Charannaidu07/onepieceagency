import csv
from datetime import datetime, timezone
import io
import secrets
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy.orm import Session
from ...core.security import require_admin
from ...db.session import get_db
from ...integrations.razorpay.client import create_refund
from ...models import (
    Appointment,
    Assignment,
    AuditLog,
    AvailabilitySlot,
    Booking,
    Category,
    ContactEnquiry,
    Notification,
    Package,
    Payment,
    Quotation,
    QuotationAcceptance,
    QuotationItem,
    Refund,
    Review,
    Service,
    ServiceArea,
    ServiceFormField,
    SystemSetting,
    User,
    Vendor,
    Worker,
)
from ...schemas.v1 import (
    AdminAssignIn,
    AdminBookingAcceptIn,
    AdminBookingRejectIn,
    AdminTransitionIn,
    AvailabilitySlotIn,
    BookingRescheduleIn,
    CategoryCRUDIn,
    ContactEnquiryPatchIn,
    FormFieldIn,
    MessagingConfigIn,
    PackageCRUDIn,
    PackagePatchIn,
    QuotationCreateIn,
    RefundCreateIn,
    ServiceAreaIn,
    ServiceCRUDIn,
    ServicePatchIn,
    SettingIn,
    TestEmailIn,
    VendorCRUDIn,
    WorkerCRUDIn,
)
from ...services.booking_engine import record_audit, transition_booking
from ...services.messaging_config import get_runtime_messaging_config, is_secret_setting_key
from ...tasks.notifications import deliver_notification_task, dispatch_event_notifications, enqueue_notification
from .bookings import serialize_booking

router = APIRouter(prefix="/admin", tags=["Admin Portal"])


@router.get("/dashboard")
def admin_dashboard(admin=Depends(require_admin), db: Session = Depends(get_db)):
    bookings = db.query(Booking).all()
    customers = db.query(User).filter(User.role == "customer", User.deleted_at.is_(None)).count()
    captured_payments = db.query(Payment).filter(Payment.status.in_(["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"])).all()
    refunds = db.query(Refund).filter(Refund.status == "PROCESSED").all()

    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    gross_paise = sum(p.amount_paise for p in captured_payments)
    refunds_paise = sum(r.amount_paise for r in refunds)
    net_paise = max(0, gross_paise - refunds_paise)
    outstanding_paise = sum(
        b.remaining_amount_paise for b in bookings if b.booking_status not in ("CANCELLED", "REJECTED")
    )

    cat_map = {c.id: c.name for c in db.query(Category).all()}
    cat_stats: dict[str, dict] = {}
    monthly: dict[str, dict] = {}

    for b in bookings:
        cname = cat_map.get(b.category_id, "Other")
        entry = cat_stats.setdefault(cname, {"category": cname, "count": 0, "collections_paise": 0})
        entry["count"] += 1
        entry["collections_paise"] += b.paid_amount_paise

        mkey = b.created_at.strftime("%Y-%m")
        m_entry = monthly.setdefault(mkey, {"month": mkey, "bookings": 0, "collections_paise": 0})
        m_entry["bookings"] += 1
        m_entry["collections_paise"] += b.paid_amount_paise

    return {
        "total_customers": customers,
        "total_bookings": len(bookings),
        "today_bookings": sum(1 for b in bookings if b.created_at.strftime("%Y-%m-%d") == today_str),
        "pending_requests": sum(
            1 for b in bookings if b.booking_status in ("REQUEST_SUBMITTED", "UNDER_REVIEW", "QUOTATION_SENT")
        ),
        "confirmed_bookings": sum(1 for b in bookings if b.booking_status in ("CONFIRMED", "ASSIGNED", "IN_PROGRESS")),
        "completed_bookings": sum(1 for b in bookings if b.booking_status == "COMPLETED"),
        "cancelled_bookings": sum(1 for b in bookings if b.booking_status in ("CANCELLED", "REJECTED")),
        "pending_payments_count": sum(
            1 for b in bookings if b.remaining_amount_paise > 0 and b.booking_status not in ("CANCELLED", "REJECTED")
        ),
        "gross_collections_paise": gross_paise,
        "refunds_paise": refunds_paise,
        "net_collections_paise": net_paise,
        "outstanding_balances_paise": outstanding_paise,
        "category_breakdown": list(cat_stats.values()),
        "monthly_trends": [monthly[k] for k in sorted(monthly.keys())],
    }


@router.get("/bookings")
def admin_list_bookings(
    category_slug: str | None = Query(default=None),
    status_filter: str | None = Query(default=None),
    q: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(Booking)
    if category_slug:
        cat = db.query(Category).filter(Category.slug == category_slug).first()
        if cat:
            query = query.filter(Booking.category_id == cat.id)
    if status_filter:
        query = query.filter(Booking.booking_status == status_filter)
    if q:
        like_q = f"%{q.strip()}%"
        query = query.filter(Booking.reference_code.ilike(like_q) | Booking.title.ilike(like_q))
    total = query.count()
    items = query.order_by(Booking.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return {"total": total, "page": page, "page_size": page_size, "items": [serialize_booking(b) for b in items]}


@router.get("/bookings/{booking_id}")
def admin_get_booking(booking_id: int, admin=Depends(require_admin), db: Session = Depends(get_db)):
    b = db.query(Booking).filter(Booking.id == booking_id).first()
    if not b:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")
    notifs = db.query(Notification).filter(Notification.booking_id == b.id).order_by(Notification.created_at.desc()).all()
    return {
        "booking": serialize_booking(b),
        "timeline": [
            {"id": h.id, "from_status": h.from_status, "to_status": h.to_status, "note": h.note, "created_at": h.created_at}
            for h in b.status_history
        ],
        "quotations": [
            {
                "id": q.id,
                "quotation_number": q.quotation_number,
                "version": q.version,
                "total_paise": q.total_paise,
                "advance_paise": q.advance_paise,
                "status": q.status,
                "agency_accepted": q.agency_accepted,
                "customer_accepted": q.customer_accepted,
            }
            for q in b.quotations
        ],
        "payments": [
            {
                "id": p.id,
                "receipt_number": p.receipt_number,
                "razorpay_order_id": p.razorpay_order_id,
                "razorpay_payment_id": p.razorpay_payment_id,
                "amount_paise": p.amount_paise,
                "refunded_paise": p.refunded_paise,
                "payment_type": p.payment_type,
                "status": p.status,
                "paid_at": p.paid_at,
            }
            for p in b.payments
        ],
        "notifications": [
            {
                "id": n.id,
                "event_type": n.event_type,
                "channel": n.channel,
                "recipient": n.recipient,
                "status": n.status,
                "message": n.message,
                "created_at": n.created_at,
            }
            for n in notifs
        ],
    }


@router.post("/bookings/{booking_id}/accept")
def admin_accept_booking(
    booking_id: int,
    payload: AdminBookingAcceptIn,
    request: Request,
    admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    b = db.query(Booking).filter(Booking.id == booking_id).first()
    if not b:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")
    if payload.quoted_amount_paise is not None:
        b.quoted_amount_paise = payload.quoted_amount_paise
        b.remaining_amount_paise = max(0, b.quoted_amount_paise - b.paid_amount_paise)
    if payload.advance_amount_paise is not None:
        b.advance_amount_paise = payload.advance_amount_paise
    b.agency_accepted = True

    policy = b.service_snapshot_json.get("payment_policy", "full")
    if policy == "full_after_approval" and not b.customer_accepted:
        next_status = "QUOTATION_SENT" if b.quotations else "UNDER_REVIEW"
    elif b.remaining_amount_paise > 0:
        next_status = "PAYMENT_PENDING"
    else:
        next_status = "CONFIRMED"

    transition_booking(db, b, next_status, admin.id, note=payload.note or "Agency accepted booking request")
    record_audit(db, actor_user_id=admin.id, action="booking.accept", entity_type="booking", entity_id=b.id, details={"quoted_paise": b.quoted_amount_paise}, ip_address=request.client.host if request.client else "")
    db.commit()
    db.refresh(b)

    dispatch_event_notifications(
        db,
        event_type="agency_accepted",
        booking_id=b.id,
        user_id=b.customer_id,
        customer_email=b.user.email,
        customer_phone=b.user.phone,
        customer_whatsapp_opt_in=b.user.whatsapp_opt_in,
        customer_subject=f"Booking Accepted ({b.reference_code}) — One Piece Agency",
        customer_message=f"One Piece Agency accepted your request {b.reference_code}. Total: INR {b.quoted_amount_paise / 100:,.2f}. {payload.note}",
        notify_agency=False,
        dedup_scope=f"aacc_{b.id}_{b.booking_status}",
    )
    return serialize_booking(b)


@router.post("/bookings/{booking_id}/reject")
def admin_reject_booking(
    booking_id: int,
    payload: AdminBookingRejectIn,
    request: Request,
    admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    b = db.query(Booking).filter(Booking.id == booking_id).first()
    if not b:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")
    b.rejection_reason = payload.reason.strip()
    transition_booking(db, b, "REJECTED", admin.id, note=payload.reason)
    record_audit(db, actor_user_id=admin.id, action="booking.reject", entity_type="booking", entity_id=b.id, details={"reason": payload.reason}, ip_address=request.client.host if request.client else "")
    db.commit()
    db.refresh(b)

    dispatch_event_notifications(
        db,
        event_type="agency_rejected",
        booking_id=b.id,
        user_id=b.customer_id,
        customer_email=b.user.email,
        customer_phone=b.user.phone,
        customer_whatsapp_opt_in=b.user.whatsapp_opt_in,
        customer_subject=f"Booking Update ({b.reference_code}) — One Piece Agency",
        customer_message=f"Your booking {b.reference_code} could not be accepted. Reason: {payload.reason}",
        notify_agency=False,
        dedup_scope=f"arej_{b.id}",
    )
    return serialize_booking(b)


@router.post("/bookings/{booking_id}/assign")
def admin_assign_booking(
    booking_id: int,
    payload: AdminAssignIn,
    request: Request,
    admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    b = db.query(Booking).filter(Booking.id == booking_id).first()
    if not b:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    if payload.worker_id and payload.appointment_date and payload.time_slot:
        conflict = (
            db.query(Appointment)
            .filter(
                Appointment.worker_id == payload.worker_id,
                Appointment.appointment_date == payload.appointment_date,
                Appointment.time_slot == payload.time_slot,
                Appointment.status == "SCHEDULED",
                Appointment.booking_id != b.id,
            )
            .first()
        )
        if conflict:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Worker already assigned at that date and time slot.")

    asn = Assignment(
        booking_id=b.id,
        worker_id=payload.worker_id,
        vendor_id=payload.vendor_id,
        assigned_by_user_id=admin.id,
        notes=payload.notes,
    )
    db.add(asn)
    if payload.appointment_date and payload.time_slot:
        b.preferred_date = payload.appointment_date
        b.preferred_time_slot = payload.time_slot
        db.add(
            Appointment(
                booking_id=b.id,
                worker_id=payload.worker_id,
                appointment_date=payload.appointment_date,
                time_slot=payload.time_slot,
                status="SCHEDULED",
            )
        )
    if b.booking_status == "CONFIRMED":
        transition_booking(db, b, "ASSIGNED", admin.id, note=payload.notes or "Assigned worker/vendor")
    record_audit(db, actor_user_id=admin.id, action="booking.assign", entity_type="booking", entity_id=b.id, details={"worker_id": payload.worker_id, "vendor_id": payload.vendor_id}, ip_address=request.client.host if request.client else "")
    db.commit()
    db.refresh(b)
    return serialize_booking(b)


@router.post("/bookings/{booking_id}/transition")
def admin_transition_booking(
    booking_id: int,
    payload: AdminTransitionIn,
    request: Request,
    admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    b = db.query(Booking).filter(Booking.id == booking_id).first()
    if not b:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")
    if payload.shipment_or_pnr_ref is not None:
        b.shipment_or_pnr_ref = payload.shipment_or_pnr_ref.strip()
    if payload.tracking_note is not None:
        b.tracking_note = payload.tracking_note.strip()
    if payload.delivery_link is not None:
        b.delivery_link = payload.delivery_link.strip()
    transition_booking(db, b, payload.to_status, admin.id, note=payload.note)
    record_audit(db, actor_user_id=admin.id, action="booking.transition", entity_type="booking", entity_id=b.id, details={"to_status": payload.to_status}, ip_address=request.client.host if request.client else "")
    db.commit()
    db.refresh(b)
    return serialize_booking(b)


@router.post("/bookings/{booking_id}/reschedule")
def admin_reschedule_booking(
    booking_id: int,
    payload: BookingRescheduleIn,
    admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    b = db.query(Booking).filter(Booking.id == booking_id).first()
    if not b:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")
    b.preferred_date = payload.preferred_date
    b.preferred_time_slot = payload.preferred_time_slot
    db.add(Appointment(booking_id=b.id, appointment_date=payload.preferred_date, time_slot=payload.preferred_time_slot, status="RESCHEDULED"))
    db.commit()
    db.refresh(b)
    return serialize_booking(b)


@router.post("/quotations", status_code=status.HTTP_201_CREATED)
def admin_create_quotation(
    payload: QuotationCreateIn,
    request: Request,
    admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    b = db.query(Booking).filter(Booking.id == payload.booking_id).first()
    if not b:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    # Invalidate prior sent quotations & reset customer acceptance on revision
    db.query(Quotation).filter(Quotation.booking_id == b.id, Quotation.status.in_(["DRAFT", "SENT"])).update({"status": "SUPERSEDED"})
    b.customer_accepted = False
    b.agency_accepted = True

    next_ver = db.query(Quotation).filter(Quotation.booking_id == b.id).count() + 1
    subtotal = sum(item.quantity * item.unit_price_paise for item in payload.items)
    total = max(0, subtotal - payload.discount_paise + payload.tax_paise)
    advance = min(payload.advance_paise, total)
    remaining = max(0, total - advance)

    q_num = f"QTN-{b.reference_code}-{next_ver}"
    q = Quotation(
        quotation_number=q_num,
        booking_id=b.id,
        version=next_ver,
        subtotal_paise=subtotal,
        discount_paise=payload.discount_paise,
        tax_paise=payload.tax_paise,
        total_paise=total,
        advance_paise=advance,
        remaining_paise=remaining,
        terms=payload.terms,
        notes=payload.notes,
        agency_accepted=True,
        customer_accepted=False,
        status="SENT" if payload.send_immediately else "DRAFT",
    )
    db.add(q)
    db.flush()

    for item in payload.items:
        db.add(
            QuotationItem(
                quotation_id=q.id,
                description=item.description,
                quantity=item.quantity,
                unit_price_paise=item.unit_price_paise,
                line_total_paise=item.quantity * item.unit_price_paise,
            )
        )
    db.add(
        QuotationAcceptance(
            quotation_id=q.id,
            quotation_version=q.version,
            actor_role="agency",
            actor_user_id=admin.id,
            decision="ACCEPTED",
            note="Quotation issued by agency",
        )
    )

    b.quoted_amount_paise = total
    b.discount_paise = payload.discount_paise
    b.tax_paise = payload.tax_paise
    b.advance_amount_paise = advance
    b.remaining_amount_paise = max(0, total - b.paid_amount_paise)
    b.quotation_status = "SENT" if payload.send_immediately else "DRAFT"
    if payload.send_immediately:
        transition_booking(db, b, "QUOTATION_SENT", admin.id, note=f"Quotation {q_num} v{next_ver} sent")

    record_audit(db, actor_user_id=admin.id, action="quotation.create", entity_type="quotation", entity_id=q.id, details={"total_paise": total, "version": next_ver}, ip_address=request.client.host if request.client else "")
    db.commit()

    if payload.send_immediately:
        dispatch_event_notifications(
            db,
            event_type="quotation_sent",
            booking_id=b.id,
            user_id=b.customer_id,
            customer_email=b.user.email,
            customer_phone=b.user.phone,
            customer_whatsapp_opt_in=b.user.whatsapp_opt_in,
            customer_subject=f"Quotation Ready ({q_num}) — One Piece Agency",
            customer_message=f"Quotation {q_num} v{next_ver} (Total: INR {total / 100:,.2f}) is ready in your Customer Dashboard.",
            notify_agency=False,
            dedup_scope=f"qsend_{q.id}",
        )

    return {"id": q.id, "quotation_number": q.quotation_number, "version": q.version, "total_paise": q.total_paise, "status": q.status}


@router.post("/quotations/{quotation_id}/send")
def admin_send_quotation(quotation_id: int, admin=Depends(require_admin), db: Session = Depends(get_db)):
    q = db.query(Quotation).filter(Quotation.id == quotation_id).first()
    if not q:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quotation not found.")
    q.status = "SENT"
    q.booking.quotation_status = "SENT"
    transition_booking(db, q.booking, "QUOTATION_SENT", admin.id, note=f"Quotation {q.quotation_number} sent")
    db.commit()
    return {"id": q.id, "status": q.status}


@router.get("/payments")
def admin_list_payments(admin=Depends(require_admin), db: Session = Depends(get_db)):
    rows = db.query(Payment).order_by(Payment.created_at.desc()).all()
    return [
        {
            "id": p.id,
            "booking_id": p.booking_id,
            "booking_reference": p.booking.reference_code if p.booking else "",
            "customer_name": p.user.name if p.user else "",
            "receipt_number": p.receipt_number,
            "razorpay_order_id": p.razorpay_order_id,
            "razorpay_payment_id": p.razorpay_payment_id,
            "amount_paise": p.amount_paise,
            "refunded_paise": p.refunded_paise,
            "payment_type": p.payment_type,
            "method": p.method,
            "status": p.status,
            "paid_at": p.paid_at,
        }
        for p in rows
    ]


@router.post("/payments/{payment_id}/refund")
def admin_refund_payment(
    payment_id: int,
    payload: RefundCreateIn,
    request: Request,
    admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    p = db.query(Payment).filter(Payment.id == payment_id).first()
    if not p or p.status not in ("CAPTURED", "PARTIALLY_REFUNDED") or not p.razorpay_payment_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only captured Razorpay payments can be refunded.")

    refundable_paise = p.amount_paise - p.refunded_paise
    req_paise = payload.amount_paise or refundable_paise
    if req_paise <= 0 or req_paise > refundable_paise:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Refund amount exceeds refundable limit ({refundable_paise} paise).")

    rzp_refund = create_refund(p.razorpay_payment_id, req_paise, {"reason": payload.reason})
    ref_row = Refund(
        payment_id=p.id,
        booking_id=p.booking_id,
        razorpay_refund_id=rzp_refund.get("id", f"rfnd_{secrets.token_hex(6)}"),
        amount_paise=req_paise,
        reason=payload.reason,
        status="PROCESSED",
        initiated_by_user_id=admin.id,
    )
    db.add(ref_row)
    p.refunded_paise += req_paise
    p.status = "REFUNDED" if p.refunded_paise >= p.amount_paise else "PARTIALLY_REFUNDED"
    if p.booking and p.refunded_paise >= p.amount_paise:
        p.booking.payment_status = "REFUNDED"
    record_audit(db, actor_user_id=admin.id, action="payment.refund", entity_type="payment", entity_id=p.id, details={"amount_paise": req_paise}, ip_address=request.client.host if request.client else "")
    db.commit()
    return {"payment_id": p.id, "refund_id": ref_row.razorpay_refund_id, "refunded_paise": p.refunded_paise, "status": p.status}


@router.get("/customers")
def admin_customers(admin=Depends(require_admin), db: Session = Depends(get_db)):
    users = db.query(User).filter(User.role == "customer", User.deleted_at.is_(None)).order_by(User.created_at.desc()).all()
    return [
        {
            "id": u.id,
            "name": u.name,
            "phone": u.phone,
            "email": u.email,
            "is_verified": u.is_verified,
            "bookings_count": len(u.bookings),
            "paid_total_paise": sum(p.amount_paise for p in u.payments if p.status in ("CAPTURED", "PARTIALLY_REFUNDED")),
            "created_at": u.created_at,
        }
        for u in users
    ]


@router.get("/notifications")
def admin_notifications(limit: int = Query(default=100, le=500), admin=Depends(require_admin), db: Session = Depends(get_db)):
    rows = db.query(Notification).order_by(Notification.created_at.desc()).limit(limit).all()
    return [
        {
            "id": n.id,
            "booking_id": n.booking_id,
            "event_type": n.event_type,
            "channel": n.channel,
            "recipient_type": n.recipient_type,
            "recipient": n.recipient,
            "subject": n.subject,
            "message": n.message,
            "status": n.status,
            "provider_message_id": n.provider_message_id,
            "error_message": n.error_message,
            "created_at": n.created_at,
        }
        for n in rows
    ]


@router.post("/notifications/{notification_id}/retry")
def admin_retry_notification(notification_id: int, admin=Depends(require_admin), db: Session = Depends(get_db)):
    notif = db.query(Notification).filter(Notification.id == notification_id).first()
    if not notif:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    result = deliver_notification_task(notif.id)
    db.refresh(notif)
    return {"id": notif.id, "status": notif.status, "error_message": notif.error_message, "result": result}


@router.get("/notifications/config")
def admin_get_messaging_config(admin=Depends(require_admin), db: Session = Depends(get_db)):
    cfg = get_runtime_messaging_config(db)
    if cfg.get("email_webhook_url"):
        email_provider = "apps_script"
    elif cfg.get("resend_api_key"):
        email_provider = "resend"
    elif cfg.get("brevo_api_key"):
        email_provider = "brevo"
    elif cfg.get("smtp_host") and cfg.get("smtp_user") and cfg.get("smtp_password"):
        email_provider = "smtp"
    else:
        email_provider = "unconfigured"
    return {
        "dry_run": cfg["dry_run"],
        "email_provider": email_provider,
        "email_webhook_url": cfg["email_webhook_url"],
        "email_webhook_secret_set": bool(cfg["email_webhook_secret"]),
        "brevo_api_key_set": bool(cfg["brevo_api_key"]),
        "smtp_host": cfg["smtp_host"] or "smtp.gmail.com",
        "smtp_port": cfg["smtp_port"],
        "smtp_user": cfg["smtp_user"] or "onepieceagency95@gmail.com",
        "smtp_password_set": bool(cfg["smtp_password"]),
        "smtp_use_tls": cfg["smtp_use_tls"],
        "email_from": cfg["email_from"] or "One Piece Agency <onepieceagency95@gmail.com>",
        "agency_email_recipients": ", ".join(cfg["agency_email_recipients"]),
        "resend_api_key_set": bool(cfg["resend_api_key"]),
        "whatsapp_configured": bool(cfg["whatsapp_access_token"] and cfg["whatsapp_phone_number_id"]),
        "whatsapp_phone_number_id": cfg["whatsapp_phone_number_id"],
        "whatsapp_agency_recipients": ", ".join(cfg["whatsapp_agency_recipients"]),
    }


@router.put("/notifications/config")
def admin_save_messaging_config(
    payload: MessagingConfigIn,
    request: Request,
    admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    kv_updates: list[tuple[str, str]] = [
        ("mail.dry_run", "true" if payload.dry_run else "false"),
        ("mail.webhook_url", payload.email_webhook_url.strip()),
        ("mail.smtp_host", payload.smtp_host.strip()),
        ("mail.smtp_port", str(payload.smtp_port)),
        ("mail.smtp_user", payload.smtp_user.strip()),
        ("mail.smtp_use_tls", "true" if payload.smtp_use_tls else "false"),
        ("mail.email_from", payload.email_from.strip()),
        ("mail.agency_email_recipients", payload.agency_email_recipients.strip()),
        ("wa.phone_number_id", payload.whatsapp_phone_number_id.strip()),
        ("wa.agency_recipients", payload.whatsapp_agency_recipients.strip()),
    ]
    if payload.email_webhook_secret.strip() and payload.email_webhook_secret.strip() != "••••••••":
        kv_updates.append(("mail.webhook_secret", payload.email_webhook_secret.strip()))
    if payload.brevo_api_key.strip() and payload.brevo_api_key.strip() != "••••••••":
        kv_updates.append(("mail.brevo_api_key", payload.brevo_api_key.strip()))
    if payload.smtp_password.strip() and payload.smtp_password.strip() != "••••••••":
        kv_updates.append(("mail.smtp_password", payload.smtp_password.strip()))
    if payload.resend_api_key.strip() and payload.resend_api_key.strip() != "••••••••":
        kv_updates.append(("mail.resend_api_key", payload.resend_api_key.strip()))
    if payload.whatsapp_access_token.strip() and payload.whatsapp_access_token.strip() != "••••••••":
        kv_updates.append(("wa.access_token", payload.whatsapp_access_token.strip()))

    for key, val in kv_updates:
        row = db.query(SystemSetting).filter(SystemSetting.key == key).first()
        if row:
            row.value = val
            row.is_public = False
        else:
            db.add(SystemSetting(key=key, value=val, description="Messaging configuration", is_public=False))

    record_audit(
        db,
        actor_user_id=admin.id,
        action="notifications.config.update",
        entity_type="system_settings",
        entity_id="messaging",
        details={"dry_run": payload.dry_run, "smtp_host": payload.smtp_host, "smtp_user": payload.smtp_user},
        ip_address=request.client.host if request.client else "",
    )
    db.commit()
    return admin_get_messaging_config(admin=admin, db=db)


@router.post("/notifications/test-email")
def admin_send_test_email(payload: TestEmailIn, admin=Depends(require_admin), db: Session = Depends(get_db)):
    cfg = get_runtime_messaging_config(db)
    target = str(payload.to_email) if payload.to_email else (cfg["agency_email_recipients"][0] if cfg["agency_email_recipients"] else "onepieceagency95@gmail.com")
    notif = enqueue_notification(
        db,
        event_type="admin_test_email",
        channel="email",
        recipient_type="agency",
        recipient=target,
        subject="Test Email — One Piece Agency",
        message=(
            "This is a live test email from One Piece Agency (Kurnool - 518001).\n\n"
            "If you received this, outgoing verification emails, booking updates, and help desk replies are working."
        ),
        dedup_scope=secrets.token_hex(6),
    )
    return {
        "id": notif.id,
        "recipient": notif.recipient,
        "status": notif.status,
        "provider_message_id": notif.provider_message_id,
        "error_message": notif.error_message,
    }


@router.post("/notifications/send")
def admin_send_manual_notification(payload: dict, admin=Depends(require_admin), db: Session = Depends(get_db)):
    channel = payload.get("channel", "both")
    email = (payload.get("recipient_email") or "").strip()
    phone = (payload.get("recipient_phone") or "").strip()
    subject = payload.get("subject") or "Update from One Piece Agency"
    message = (payload.get("message") or "").strip()
    booking_id = payload.get("booking_id")
    user_id = payload.get("user_id")
    if not message:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Message is required.")

    created = []
    scope = secrets.token_hex(6)
    if channel in ("email", "both") and email:
        created.append(enqueue_notification(db, event_type="manual_admin", channel="email", recipient_type="customer", recipient=email, subject=subject, message=message, booking_id=booking_id, user_id=user_id, dedup_scope=scope))
    if channel in ("whatsapp", "both") and phone:
        created.append(enqueue_notification(db, event_type="manual_admin", channel="whatsapp", recipient_type="customer", recipient=phone, subject="", message=message, booking_id=booking_id, user_id=user_id, dedup_scope=scope))
    return [
        {
            "id": c.id,
            "channel": c.channel,
            "recipient": c.recipient,
            "status": c.status,
            "error_message": c.error_message,
        }
        for c in created
    ]


@router.get("/reports")
def admin_reports(admin=Depends(require_admin), db: Session = Depends(get_db)):
    payments = db.query(Payment).filter(Payment.status.in_(["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"])).all()
    daily: dict[str, int] = {}
    monthly: dict[str, int] = {}
    yearly: dict[str, int] = {}
    for p in payments:
        dt = p.paid_at or p.created_at
        net = max(0, p.amount_paise - p.refunded_paise)
        daily[dt.strftime("%Y-%m-%d")] = daily.get(dt.strftime("%Y-%m-%d"), 0) + net
        monthly[dt.strftime("%Y-%m")] = monthly.get(dt.strftime("%Y-%m"), 0) + net
        yearly[dt.strftime("%Y")] = yearly.get(dt.strftime("%Y"), 0) + net
    return {
        "daily": [{"period": k, "net_paise": v} for k, v in sorted(daily.items(), reverse=True)],
        "monthly": [{"period": k, "net_paise": v} for k, v in sorted(monthly.items(), reverse=True)],
        "yearly": [{"period": k, "net_paise": v} for k, v in sorted(yearly.items(), reverse=True)],
    }


@router.get("/reports/export")
def admin_export_csv(admin=Depends(require_admin), db: Session = Depends(get_db)):
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Reference", "Title", "Mode", "Status", "Payment Status", "Quoted INR", "Paid INR", "Remaining INR", "Created UTC"])
    for b in db.query(Booking).order_by(Booking.created_at.desc()).all():
        writer.writerow([
            b.reference_code,
            b.title,
            b.booking_mode,
            b.booking_status,
            b.payment_status,
            f"{b.quoted_amount_paise / 100:.2f}",
            f"{b.paid_amount_paise / 100:.2f}",
            f"{b.remaining_amount_paise / 100:.2f}",
            b.created_at.isoformat(),
        ])
    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="onepiece-bookings-report.csv"'},
    )


@router.get("/audit-logs")
def admin_audit_logs(limit: int = Query(default=100, le=300), admin=Depends(require_admin), db: Session = Depends(get_db)):
    rows = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [
        {
            "id": a.id,
            "actor_user_id": a.actor_user_id,
            "action": a.action,
            "entity_type": a.entity_type,
            "entity_id": a.entity_id,
            "details": a.details_json,
            "ip_address": a.ip_address,
            "created_at": a.created_at,
        }
        for a in rows
    ]


# Dynamic Catalog, Workers, Vendors, Areas, Slots, Enquiries, Reviews & Settings CRUD
@router.post("/categories", status_code=status.HTTP_201_CREATED)
def admin_create_category(payload: CategoryCRUDIn, admin=Depends(require_admin), db: Session = Depends(get_db)):
    row = Category(**payload.model_dump())
    db.add(row)
    record_audit(db, actor_user_id=admin.id, action="category.create", entity_type="category", entity_id=payload.slug)
    db.commit()
    db.refresh(row)
    return {"id": row.id, "name": row.name, "slug": row.slug}


@router.patch("/categories/{category_id}")
def admin_update_category(category_id: int, payload: CategoryCRUDIn, admin=Depends(require_admin), db: Session = Depends(get_db)):
    row = db.query(Category).filter(Category.id == category_id).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")
    for k, v in payload.model_dump().items():
        setattr(row, k, v)
    db.commit()
    return {"id": row.id, "name": row.name, "is_active": row.is_active}


@router.get("/services")
def admin_list_services(admin=Depends(require_admin), db: Session = Depends(get_db)):
    cats = {c.id: c.name for c in db.query(Category).all()}
    services = db.query(Service).order_by(Service.sort_order.asc(), Service.id.asc()).all()
    return [
        {
            "id": s.id,
            "category_id": s.category_id,
            "category_name": cats.get(s.category_id, ""),
            "subcategory_id": s.subcategory_id,
            "name": s.name,
            "slug": s.slug,
            "description": s.description,
            "pricing_model": s.pricing_model,
            "payment_policy": s.payment_policy,
            "workflow_type": s.workflow_type,
            "base_price_paise": s.base_price_paise,
            "starting_price_paise": s.starting_price_paise,
            "inspection_fee_paise": s.inspection_fee_paise,
            "advance_percentage": s.advance_percentage,
            "is_demo_price": s.is_demo_price,
            "duration_minutes": s.duration_minutes,
            "service_area_note": s.service_area_note,
            "terms_and_conditions": s.terms_and_conditions,
            "cancellation_policy": s.cancellation_policy,
            "is_active": s.is_active,
            "is_featured": s.is_featured,
            "form_fields": [
                {
                    "id": f.id,
                    "field_key": f.field_key,
                    "label": f.label,
                    "field_type": f.field_type,
                    "placeholder": f.placeholder,
                    "options": f.options_json,
                    "is_required": f.is_required,
                    "sort_order": f.sort_order,
                }
                for f in s.form_fields
            ],
            "packages": [
                {
                    "id": p.id,
                    "service_id": p.service_id,
                    "name": p.name,
                    "slug": p.slug,
                    "description": p.description,
                    "destination_or_scope": p.destination_or_scope,
                    "duration_label": p.duration_label,
                    "days_count": p.days_count,
                    "nights_count": p.nights_count,
                    "price_paise": p.price_paise,
                    "advance_percentage": p.advance_percentage,
                    "max_group_size": p.max_group_size,
                    "is_customizable": p.is_customizable,
                    "is_demo_price": p.is_demo_price,
                    "is_featured": p.is_featured,
                    "is_active": p.is_active,
                }
                for p in s.packages
            ],
        }
        for s in services
    ]


@router.post("/services", status_code=status.HTTP_201_CREATED)
def admin_create_service(payload: ServiceCRUDIn, request: Request, admin=Depends(require_admin), db: Session = Depends(get_db)):
    if db.query(Service).filter(Service.slug == payload.slug.strip()).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A service with this slug already exists.")
    if not db.query(Category).filter(Category.id == payload.category_id).first():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")
    data = payload.model_dump()
    data["slug"] = data["slug"].strip()
    row = Service(**data)
    db.add(row)
    record_audit(db, actor_user_id=admin.id, action="service.create", entity_type="service", entity_id=data["slug"], ip_address=request.client.host if request.client else "")
    db.commit()
    db.refresh(row)
    return {"id": row.id, "name": row.name, "slug": row.slug, "is_active": row.is_active}


@router.patch("/services/{service_id}")
def admin_update_service(service_id: int, payload: ServicePatchIn, request: Request, admin=Depends(require_admin), db: Session = Depends(get_db)):
    row = db.query(Service).filter(Service.id == service_id).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service not found.")
    updates = payload.model_dump(exclude_unset=True)
    if "slug" in updates and updates["slug"] is not None:
        updates["slug"] = updates["slug"].strip()
        existing = db.query(Service).filter(Service.slug == updates["slug"], Service.id != service_id).first()
        if existing:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Slug is already used by another service.")
    if "category_id" in updates and updates["category_id"] is not None:
        if not db.query(Category).filter(Category.id == updates["category_id"]).first():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")
    for k, v in updates.items():
        setattr(row, k, v)
    record_audit(db, actor_user_id=admin.id, action="service.update", entity_type="service", entity_id=row.id, details={"fields": list(updates.keys())}, ip_address=request.client.host if request.client else "")
    db.commit()
    db.refresh(row)
    return {
        "id": row.id,
        "name": row.name,
        "slug": row.slug,
        "base_price_paise": row.base_price_paise,
        "starting_price_paise": row.starting_price_paise,
        "payment_policy": row.payment_policy,
        "is_active": row.is_active,
    }


@router.delete("/services/{service_id}")
def admin_delete_service(service_id: int, request: Request, admin=Depends(require_admin), db: Session = Depends(get_db)):
    row = db.query(Service).filter(Service.id == service_id).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service not found.")
    bookings_count = db.query(Booking).filter(Booking.service_id == service_id).count()
    reviews_count = db.query(Review).filter(Review.service_id == service_id).count()
    if bookings_count > 0 or reviews_count > 0:
        row.is_active = False
        record_audit(db, actor_user_id=admin.id, action="service.deactivate", entity_type="service", entity_id=service_id, details={"bookings_count": bookings_count}, ip_address=request.client.host if request.client else "")
        db.commit()
        return {
            "id": service_id,
            "deleted": False,
            "archived": True,
            "detail": "Service has historical bookings and was disabled instead of permanently deleted.",
        }
    db.delete(row)
    record_audit(db, actor_user_id=admin.id, action="service.delete", entity_type="service", entity_id=service_id, ip_address=request.client.host if request.client else "")
    db.commit()
    return {"id": service_id, "deleted": True, "archived": False}


@router.put("/services/{service_id}/form-fields")
def admin_replace_form_fields(service_id: int, fields: list[FormFieldIn], request: Request, admin=Depends(require_admin), db: Session = Depends(get_db)):
    svc = db.query(Service).filter(Service.id == service_id).first()
    if not svc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service not found.")
    db.query(ServiceFormField).filter(ServiceFormField.service_id == service_id).delete()
    for idx, f in enumerate(fields):
        data = f.model_dump()
        data["sort_order"] = data.get("sort_order", idx) or idx
        db.add(ServiceFormField(service_id=service_id, **data))
    record_audit(db, actor_user_id=admin.id, action="service.form_fields.update", entity_type="service", entity_id=service_id, details={"count": len(fields)}, ip_address=request.client.host if request.client else "")
    db.commit()
    return {"updated": len(fields)}


@router.post("/packages", status_code=status.HTTP_201_CREATED)
def admin_create_package(payload: PackageCRUDIn, admin=Depends(require_admin), db: Session = Depends(get_db)):
    if db.query(Package).filter(Package.slug == payload.slug.strip()).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A package with this slug already exists.")
    if not db.query(Service).filter(Service.id == payload.service_id).first():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service not found.")
    data = payload.model_dump()
    data["slug"] = data["slug"].strip()
    row = Package(**data)
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": row.id, "name": row.name, "slug": row.slug, "price_paise": row.price_paise, "is_customizable": row.is_customizable, "is_active": row.is_active}


@router.patch("/packages/{package_id}")
def admin_update_package(package_id: int, payload: PackagePatchIn, admin=Depends(require_admin), db: Session = Depends(get_db)):
    row = db.query(Package).filter(Package.id == package_id).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Package not found.")
    updates = payload.model_dump(exclude_unset=True)
    if "slug" in updates and updates["slug"] is not None:
        updates["slug"] = updates["slug"].strip()
        if db.query(Package).filter(Package.slug == updates["slug"], Package.id != package_id).first():
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Package slug already exists.")
    for k, v in updates.items():
        setattr(row, k, v)
    db.commit()
    db.refresh(row)
    return {"id": row.id, "name": row.name, "price_paise": row.price_paise, "is_customizable": row.is_customizable, "is_active": row.is_active}


@router.delete("/packages/{package_id}")
def admin_delete_package(package_id: int, admin=Depends(require_admin), db: Session = Depends(get_db)):
    row = db.query(Package).filter(Package.id == package_id).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Package not found.")
    used = db.query(Booking).filter(Booking.package_id == package_id).count()
    if used > 0:
        row.is_active = False
        db.commit()
        return {"id": package_id, "deleted": False, "archived": True}
    db.delete(row)
    db.commit()
    return {"id": package_id, "deleted": True, "archived": False}


@router.get("/workers")
def admin_list_workers(admin=Depends(require_admin), db: Session = Depends(get_db)):
    return db.query(Worker).order_by(Worker.id.desc()).all()


@router.post("/workers", status_code=status.HTTP_201_CREATED)
def admin_create_worker(payload: WorkerCRUDIn, admin=Depends(require_admin), db: Session = Depends(get_db)):
    row = Worker(**payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.get("/vendors")
def admin_list_vendors(admin=Depends(require_admin), db: Session = Depends(get_db)):
    return db.query(Vendor).order_by(Vendor.id.desc()).all()


@router.post("/vendors", status_code=status.HTTP_201_CREATED)
def admin_create_vendor(payload: VendorCRUDIn, admin=Depends(require_admin), db: Session = Depends(get_db)):
    row = Vendor(**payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.post("/service-areas", status_code=status.HTTP_201_CREATED)
def admin_create_service_area(payload: ServiceAreaIn, admin=Depends(require_admin), db: Session = Depends(get_db)):
    row = ServiceArea(**payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.post("/availability-slots", status_code=status.HTTP_201_CREATED)
def admin_create_slot(payload: AvailabilitySlotIn, admin=Depends(require_admin), db: Session = Depends(get_db)):
    row = AvailabilitySlot(**payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.get("/enquiries")
def admin_list_enquiries(admin=Depends(require_admin), db: Session = Depends(get_db)):
    rows = db.query(ContactEnquiry).order_by(ContactEnquiry.created_at.desc()).all()
    return [
        {
            "id": r.id,
            "name": r.name,
            "phone": r.phone,
            "email": r.email,
            "subject": r.subject,
            "message": r.message,
            "status": r.status,
            "created_at": r.created_at,
        }
        for r in rows
    ]


@router.patch("/enquiries/{enquiry_id}")
def admin_update_enquiry(
    enquiry_id: int,
    payload: ContactEnquiryPatchIn,
    request: Request,
    admin=Depends(require_admin),
    db: Session = Depends(get_db),
):
    row = db.query(ContactEnquiry).filter(ContactEnquiry.id == enquiry_id).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Enquiry not found.")
    row.status = payload.status
    if payload.reply_message.strip():
        enqueue_notification(
            db,
            event_type="enquiry_reply",
            channel="email",
            recipient_type="customer",
            recipient=row.email,
            subject=f"Re: {row.subject} — One Piece Agency",
            message=f"Hello {row.name},\n\n{payload.reply_message.strip()}\n\nRegards,\nOne Piece Agency, Kurnool",
            dedup_scope=f"enq_reply_{row.id}_{secrets.token_hex(4)}",
        )
    record_audit(
        db,
        actor_user_id=admin.id,
        action="enquiry.update",
        entity_type="contact_enquiry",
        entity_id=row.id,
        details={"status": payload.status, "replied": bool(payload.reply_message.strip())},
        ip_address=request.client.host if request.client else "",
    )
    db.commit()
    db.refresh(row)
    return {"id": row.id, "status": row.status}


@router.get("/reviews")
def admin_list_reviews(admin=Depends(require_admin), db: Session = Depends(get_db)):
    return db.query(Review).order_by(Review.created_at.desc()).all()


@router.post("/reviews/{review_id}/approve")
def admin_approve_review(review_id: int, approve: bool = True, admin=Depends(require_admin), db: Session = Depends(get_db)):
    rev = db.query(Review).filter(Review.id == review_id).first()
    if not rev:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found.")
    rev.is_approved = approve
    db.commit()
    return {"id": rev.id, "is_approved": rev.is_approved}


@router.get("/settings")
def admin_get_settings(admin=Depends(require_admin), db: Session = Depends(get_db)):
    rows = db.query(SystemSetting).order_by(SystemSetting.key.asc()).all()
    return [
        {
            "id": r.id,
            "key": r.key,
            "value": "••••••••" if (is_secret_setting_key(r.key) and r.value) else r.value,
            "description": r.description,
            "is_public": r.is_public,
        }
        for r in rows
    ]


@router.put("/settings")
def admin_save_settings(items: list[SettingIn], admin=Depends(require_admin), db: Session = Depends(get_db)):
    for item in items:
        if is_secret_setting_key(item.key) and item.value == "••••••••":
            continue
        row = db.query(SystemSetting).filter(SystemSetting.key == item.key).first()
        if row:
            row.value = item.value
            row.is_public = False if is_secret_setting_key(item.key) else item.is_public
        else:
            db.add(
                SystemSetting(
                    key=item.key,
                    value=item.value,
                    description=item.description,
                    is_public=False if is_secret_setting_key(item.key) else item.is_public,
                )
            )
    record_audit(db, actor_user_id=admin.id, action="settings.update", entity_type="system_settings", entity_id="bulk")
    db.commit()
    return {"updated": len(items)}
