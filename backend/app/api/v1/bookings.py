import io
from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile, status
from sqlalchemy.orm import Session
from ...core.security import get_current_user, require_verified_user, utcnow
from ...db.session import get_db
from ...integrations.storage.files import read_private_upload, save_private_upload
from ...models import (
    Appointment,
    AvailabilitySlot,
    Booking,
    BookingAttachment,
    BookingFormResponse,
    BookingStatusHistory,
    FileUpload,
    Package,
    Quotation,
    QuotationAcceptance,
    Review,
    Service,
)
from ...schemas.v1 import (
    BookingCancelIn,
    BookingCreateIn,
    BookingRescheduleIn,
    QuotationDecisionIn,
    ReviewCreateIn,
)
from ...services.booking_engine import (
    build_service_snapshot,
    generate_booking_reference,
    transition_booking,
    validate_dynamic_responses,
)
from ...tasks.notifications import dispatch_event_notifications
from ...templates.pdf.documents import build_quotation_pdf

router = APIRouter(tags=["Bookings & Quotations"])


def serialize_booking(b: Booking) -> dict:
    responses = b.form_responses[0].responses_json if b.form_responses else {}
    return {
        "id": b.id,
        "reference_code": b.reference_code,
        "customer_id": b.customer_id,
        "customer_name": b.user.name if b.user else "",
        "customer_email": b.user.email if b.user else "",
        "customer_phone": b.user.phone if b.user else "",
        "category_id": b.category_id,
        "service_id": b.service_id,
        "package_id": b.package_id,
        "booking_mode": b.booking_mode,
        "title": b.title,
        "service_snapshot": b.service_snapshot_json,
        "contact_info": b.contact_info_json,
        "billing_info": b.billing_info_json,
        "service_address": b.service_address_json,
        "preferred_date": b.preferred_date,
        "preferred_time_slot": b.preferred_time_slot,
        "special_instructions": b.special_instructions,
        "shipment_or_pnr_ref": b.shipment_or_pnr_ref,
        "tracking_note": b.tracking_note,
        "delivery_link": b.delivery_link,
        "quoted_amount_paise": b.quoted_amount_paise,
        "tax_paise": b.tax_paise,
        "discount_paise": b.discount_paise,
        "advance_amount_paise": b.advance_amount_paise,
        "paid_amount_paise": b.paid_amount_paise,
        "remaining_amount_paise": b.remaining_amount_paise,
        "booking_status": b.booking_status,
        "quotation_status": b.quotation_status,
        "payment_status": b.payment_status,
        "fulfillment_status": b.fulfillment_status,
        "agency_accepted": b.agency_accepted,
        "customer_accepted": b.customer_accepted,
        "cancellation_reason": b.cancellation_reason,
        "rejection_reason": b.rejection_reason,
        "form_responses": responses,
        "attachments": [
            {
                "id": a.id,
                "kind": a.attachment_kind,
                "filename": a.file_upload.original_filename,
                "content_type": a.file_upload.content_type,
                "size_bytes": a.file_upload.size_bytes,
                "created_at": a.created_at,
            }
            for a in b.attachments
            if a.file_upload
        ],
        "assignments": [
            {
                "id": asn.id,
                "worker_name": asn.worker.name if asn.worker else None,
                "worker_phone": asn.worker.phone if asn.worker else None,
                "vendor_name": asn.vendor.name if asn.vendor else None,
                "status": asn.status,
                "notes": asn.notes,
            }
            for asn in b.assignments
        ],
        "created_at": b.created_at,
        "updated_at": b.updated_at,
    }


@router.post("/bookings", status_code=status.HTTP_201_CREATED)
def create_booking(
    payload: BookingCreateIn,
    current_user=Depends(require_verified_user),
    db: Session = Depends(get_db),
):
    service = db.query(Service).filter(Service.id == payload.service_id, Service.is_active.is_(True)).first()
    if not service:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service not found or inactive.")

    package = None
    if payload.package_id is not None:
        package = db.query(Package).filter(Package.id == payload.package_id, Package.service_id == service.id, Package.is_active.is_(True)).first()
        if not package:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Selected package not found.")

    cleaned_responses = validate_dynamic_responses(service.form_fields, payload.form_responses)

    # Slot capacity & holiday check if appointment date+slot requested
    matched_slot = None
    if payload.preferred_date and payload.preferred_time_slot:
        holiday = (
            db.query(AvailabilitySlot)
            .filter(AvailabilitySlot.is_holiday.is_(True), AvailabilitySlot.holiday_date == payload.preferred_date, AvailabilitySlot.is_active.is_(True))
            .first()
        )
        if holiday:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected date is marked as an agency holiday.")
        matched_slot = (
            db.query(AvailabilitySlot)
            .filter(AvailabilitySlot.slot_label == payload.preferred_time_slot, AvailabilitySlot.is_active.is_(True))
            .first()
        )
        if matched_slot:
            booked = (
                db.query(Appointment)
                .filter(
                    Appointment.appointment_date == payload.preferred_date,
                    Appointment.time_slot == matched_slot.slot_label,
                    Appointment.status.in_(["SCHEDULED", "RESCHEDULED"]),
                )
                .count()
            )
            if booked >= matched_slot.capacity:
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Selected time slot is fully booked.")

    quoted_paise = 0
    advance_paise = 0
    initial_status = "REQUEST_SUBMITTED"

    if payload.booking_mode != "customized":
        if package and not package.is_customizable and package.price_paise > 0:
            quoted_paise = package.price_paise
        elif service.pricing_model == "fixed" and service.base_price_paise > 0:
            quoted_paise = service.base_price_paise
        elif service.pricing_model == "inspection" and service.inspection_fee_paise > 0:
            quoted_paise = service.inspection_fee_paise

    if service.payment_policy == "full" and quoted_paise > 0 and payload.booking_mode in ("standard", "package"):
        initial_status = "PAYMENT_PENDING"

    if service.payment_policy == "advance" and quoted_paise > 0:
        pct = package.advance_percentage if package and package.advance_percentage else service.advance_percentage
        advance_paise = (quoted_paise * (pct or 30)) // 100

    snapshot = build_service_snapshot(service, package)
    booking = Booking(
        reference_code=generate_booking_reference(db),
        customer_id=current_user.id,
        category_id=service.category_id,
        service_id=service.id,
        package_id=package.id if package else None,
        booking_mode=payload.booking_mode,
        title=payload.title.strip(),
        service_snapshot_json=snapshot,
        contact_info_json=payload.contact_info or {"name": current_user.name, "phone": current_user.phone, "email": current_user.email},
        billing_info_json=payload.billing_info,
        service_address_json=payload.service_address,
        preferred_date=payload.preferred_date,
        preferred_time_slot=payload.preferred_time_slot,
        special_instructions=payload.special_instructions.strip(),
        quoted_amount_paise=quoted_paise,
        advance_amount_paise=advance_paise,
        paid_amount_paise=0,
        remaining_amount_paise=quoted_paise,
        booking_status=initial_status,
        payment_status="UNPAID",
    )
    db.add(booking)
    db.flush()

    db.add(BookingFormResponse(booking_id=booking.id, responses_json=cleaned_responses))
    db.add(
        BookingStatusHistory(
            booking_id=booking.id,
            from_status="",
            to_status=initial_status,
            actor_user_id=current_user.id,
            note="Booking submitted by customer",
        )
    )
    if payload.preferred_date and payload.preferred_time_slot:
        db.add(
            Appointment(
                booking_id=booking.id,
                slot_id=matched_slot.id if matched_slot else None,
                appointment_date=payload.preferred_date,
                time_slot=payload.preferred_time_slot,
                status="SCHEDULED",
            )
        )

    db.commit()
    db.refresh(booking)

    dispatch_event_notifications(
        db,
        event_type="new_booking",
        booking_id=booking.id,
        user_id=current_user.id,
        customer_email=current_user.email,
        customer_phone=current_user.phone,
        customer_whatsapp_opt_in=current_user.whatsapp_opt_in,
        customer_subject=f"Booking Received ({booking.reference_code}) — One Piece Agency",
        customer_message=(
            f"Hello {current_user.name}, we received your request {booking.reference_code} for {booking.title}.\n"
            f"Status: {booking.booking_status}. Amount: INR {booking.quoted_amount_paise / 100:,.2f}."
        ),
        agency_subject=f"New Booking {booking.reference_code} — {service.name}",
        agency_message=(
            f"NEW BOOKING: {booking.reference_code}\n"
            f"Customer: {current_user.name} ({current_user.phone})\n"
            f"Service: {service.name} ({booking.booking_mode})\n"
            f"Status: {booking.booking_status}"
        ),
        dedup_scope=f"new_{booking.id}",
    )
    return serialize_booking(booking)


@router.get("/bookings")
def list_my_bookings(current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Booking).filter(Booking.customer_id == current_user.id).order_by(Booking.created_at.desc()).all()
    return [serialize_booking(b) for b in rows]


@router.get("/bookings/{booking_id}")
def get_booking(booking_id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    b = db.query(Booking).filter(Booking.id == booking_id).first()
    if not b or (b.customer_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")
    return serialize_booking(b)


@router.post("/bookings/{booking_id}/cancel")
def cancel_booking(
    booking_id: int,
    payload: BookingCancelIn,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    b = db.query(Booking).filter(Booking.id == booking_id, Booking.customer_id == current_user.id).first()
    if not b:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")
    transition_booking(db, b, "CANCELLED", current_user.id, note=payload.reason)
    b.cancellation_reason = payload.reason.strip()
    db.query(Appointment).filter(Appointment.booking_id == b.id, Appointment.status == "SCHEDULED").update({"status": "CANCELLED"})
    db.commit()
    db.refresh(b)
    return serialize_booking(b)


@router.post("/bookings/{booking_id}/reschedule")
def reschedule_booking(
    booking_id: int,
    payload: BookingRescheduleIn,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    b = db.query(Booking).filter(Booking.id == booking_id, Booking.customer_id == current_user.id).first()
    if not b:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")
    if b.booking_status in ("COMPLETED", "CANCELLED", "REJECTED"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot reschedule this booking.")

    b.preferred_date = payload.preferred_date
    b.preferred_time_slot = payload.preferred_time_slot
    db.query(Appointment).filter(Appointment.booking_id == b.id, Appointment.status == "SCHEDULED").update({"status": "RESCHEDULED"})
    db.add(
        Appointment(
            booking_id=b.id,
            appointment_date=payload.preferred_date,
            time_slot=payload.preferred_time_slot,
            status="SCHEDULED",
        )
    )
    db.add(
        BookingStatusHistory(
            booking_id=b.id,
            from_status=b.booking_status,
            to_status=b.booking_status,
            actor_user_id=current_user.id,
            note=f"Rescheduled to {payload.preferred_date} ({payload.preferred_time_slot}). {payload.note}".strip(),
        )
    )
    db.commit()
    db.refresh(b)
    return serialize_booking(b)


@router.get("/bookings/{booking_id}/timeline")
def booking_timeline(booking_id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    b = db.query(Booking).filter(Booking.id == booking_id).first()
    if not b or (b.customer_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")
    return [
        {
            "id": h.id,
            "from_status": h.from_status,
            "to_status": h.to_status,
            "note": h.note,
            "created_at": h.created_at,
        }
        for h in b.status_history
    ]


@router.get("/bookings/{booking_id}/quotations")
def booking_quotations(booking_id: int, current_user=Depends(get_current_user), db: Session = Depends(get_db)):
    b = db.query(Booking).filter(Booking.id == booking_id).first()
    if not b or (b.customer_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")
    return [
        {
            "id": q.id,
            "quotation_number": q.quotation_number,
            "version": q.version,
            "subtotal_paise": q.subtotal_paise,
            "discount_paise": q.discount_paise,
            "tax_paise": q.tax_paise,
            "total_paise": q.total_paise,
            "advance_paise": q.advance_paise,
            "remaining_paise": q.remaining_paise,
            "terms": q.terms,
            "notes": q.notes,
            "agency_accepted": q.agency_accepted,
            "customer_accepted": q.customer_accepted,
            "status": q.status,
            "expires_at": q.expires_at,
            "items": [
                {
                    "id": i.id,
                    "description": i.description,
                    "quantity": i.quantity,
                    "unit_price_paise": i.unit_price_paise,
                    "line_total_paise": i.line_total_paise,
                }
                for i in q.items
            ],
            "created_at": q.created_at,
        }
        for q in b.quotations
    ]


@router.post("/bookings/{booking_id}/attachments")
async def upload_booking_attachment(
    booking_id: int,
    attachment_kind: str = "customer_reference",
    file: UploadFile = File(...),
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    b = db.query(Booking).filter(Booking.id == booking_id).first()
    if not b or (b.customer_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    saved = await save_private_upload(file)
    upload = FileUpload(owner_user_id=current_user.id, **saved)
    db.add(upload)
    db.flush()

    att = BookingAttachment(
        booking_id=b.id,
        file_upload_id=upload.id,
        attachment_kind=attachment_kind,
        uploaded_by_user_id=current_user.id,
    )
    db.add(att)
    db.commit()
    db.refresh(b)
    return serialize_booking(b)


@router.get("/bookings/{booking_id}/attachments/{attachment_id}/download")
def download_attachment(
    booking_id: int,
    attachment_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    att = db.query(BookingAttachment).filter(BookingAttachment.id == attachment_id, BookingAttachment.booking_id == booking_id).first()
    if not att:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Attachment not found.")
    b = att.booking
    if b.customer_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to access this attachment.")

    raw = read_private_upload(att.file_upload.storage_key, att.file_upload.storage_provider)
    return Response(
        content=raw,
        media_type=att.file_upload.content_type,
        headers={"Content-Disposition": f'attachment; filename="{att.file_upload.original_filename}"'},
    )


@router.post("/quotations/{quotation_id}/accept")
def accept_quotation(
    quotation_id: int,
    payload: QuotationDecisionIn,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Quotation).filter(Quotation.id == quotation_id).first()
    if not q or q.booking.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quotation not found.")
    if q.status != "SENT":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only sent quotations can be accepted.")

    q.customer_accepted = True
    q.status = "ACCEPTED"
    q.locked_at = utcnow()
    db.add(
        QuotationAcceptance(
            quotation_id=q.id,
            quotation_version=q.version,
            actor_role="customer",
            actor_user_id=current_user.id,
            decision="ACCEPTED",
            note=payload.note,
        )
    )

    b = q.booking
    b.customer_accepted = True
    b.quoted_amount_paise = q.total_paise
    b.tax_paise = q.tax_paise
    b.discount_paise = q.discount_paise
    b.advance_amount_paise = q.advance_paise
    b.remaining_amount_paise = max(0, q.total_paise - b.paid_amount_paise)
    b.quotation_status = "ACCEPTED"

    transition_booking(
        db,
        b,
        "CUSTOMER_ACCEPTED",
        current_user.id,
        note=f"Customer accepted quotation {q.quotation_number} v{q.version}",
    )
    if b.agency_accepted:
        transition_booking(
            db,
            b,
            "PAYMENT_PENDING",
            current_user.id,
            note="Both agency and customer accepted; awaiting payment",
        )
    db.commit()
    db.refresh(b)

    dispatch_event_notifications(
        db,
        event_type="quotation_accepted",
        booking_id=b.id,
        user_id=current_user.id,
        customer_email=current_user.email,
        customer_phone=current_user.phone,
        customer_whatsapp_opt_in=current_user.whatsapp_opt_in,
        customer_subject=f"Quotation Accepted ({q.quotation_number}) — Proceed to Payment",
        customer_message=f"You accepted {q.quotation_number} for {b.reference_code}. Complete payment in your dashboard.",
        agency_subject=f"Customer Accepted {q.quotation_number} ({b.reference_code})",
        agency_message=f"Customer {current_user.name} accepted quotation {q.quotation_number} v{q.version}.",
        dedup_scope=f"qacc_{q.id}_{q.version}",
    )
    return serialize_booking(b)


@router.post("/quotations/{quotation_id}/reject")
def reject_quotation(
    quotation_id: int,
    payload: QuotationDecisionIn,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Quotation).filter(Quotation.id == quotation_id).first()
    if not q or q.booking.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quotation not found.")
    q.status = "REJECTED"
    q.customer_accepted = False
    b = q.booking
    b.customer_accepted = False
    b.quotation_status = "REJECTED"
    db.add(
        QuotationAcceptance(
            quotation_id=q.id,
            quotation_version=q.version,
            actor_role="customer",
            actor_user_id=current_user.id,
            decision="REJECTED",
            note=payload.note,
        )
    )
    transition_booking(db, b, "UNDER_REVIEW", current_user.id, note=f"Customer rejected quotation {q.quotation_number}: {payload.note}")
    db.commit()
    return serialize_booking(b)


@router.post("/quotations/{quotation_id}/request-changes")
def request_quotation_changes(
    quotation_id: int,
    payload: QuotationDecisionIn,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Quotation).filter(Quotation.id == quotation_id).first()
    if not q or q.booking.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quotation not found.")
    q.status = "CHANGES_REQUESTED"
    q.customer_accepted = False
    b = q.booking
    b.customer_accepted = False
    b.quotation_status = "CHANGES_REQUESTED"
    db.add(
        QuotationAcceptance(
            quotation_id=q.id,
            quotation_version=q.version,
            actor_role="customer",
            actor_user_id=current_user.id,
            decision="CHANGES_REQUESTED",
            note=payload.note,
        )
    )
    transition_booking(db, b, "UNDER_REVIEW", current_user.id, note=f"Customer requested changes: {payload.note}")
    db.commit()
    return serialize_booking(b)


@router.get("/quotations/{quotation_id}/pdf")
def download_quotation_pdf(
    quotation_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Quotation).filter(Quotation.id == quotation_id).first()
    if not q:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quotation not found.")
    if q.booking.customer_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Unauthorized.")
    pdf_bytes = build_quotation_pdf(quotation=q, booking=q.booking, customer=q.booking.user)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{q.quotation_number}-v{q.version}.pdf"'},
    )


@router.post("/reviews", status_code=status.HTTP_201_CREATED)
def submit_review(
    payload: ReviewCreateIn,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    b = db.query(Booking).filter(Booking.id == payload.booking_id, Booking.customer_id == current_user.id).first()
    if not b:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")
    if b.booking_status != "COMPLETED":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reviews are enabled after service completion.")
    if db.query(Review).filter(Review.booking_id == b.id).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Review already submitted for this booking.")
    rev = Review(
        booking_id=b.id,
        user_id=current_user.id,
        service_id=b.service_id,
        rating=payload.rating,
        comment=payload.comment.strip(),
        is_approved=False,
    )
    db.add(rev)
    db.commit()
    db.refresh(rev)
    return {"id": rev.id, "message": "Thank you! Review submitted for moderation."}
