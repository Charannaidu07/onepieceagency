from datetime import datetime, timezone
import json
from pathlib import Path
import secrets
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from ..auth import get_current_user
from ..config import get_settings
from ..database import get_db
from ..models.booking import Booking
from ..models.package import ServicePackage
from ..models.user import User
from ..notifications import notify_customer_and_agency
from ..schemas.booking import (
    BookingCreateRequest,
    BookingResponse,
    CustomerQuotationDecisionRequest,
)
from ..services import (
    generate_booking_code,
    initial_booking_status,
    resolve_payment_rule,
)

router = APIRouter(prefix="/api/bookings", tags=["Bookings"])

MAX_UPLOAD_BYTES = 10 * 1024 * 1024


def serialize_booking(booking: Booking) -> BookingResponse:
    try:
        form_details = json.loads(booking.form_details_json or "{}")
    except json.JSONDecodeError:
        form_details = {}
    try:
        documents = json.loads(booking.documents_json or "[]")
    except json.JSONDecodeError:
        documents = []

    return BookingResponse(
        id=booking.id,
        booking_code=booking.booking_code,
        user_id=booking.user_id,
        package_id=booking.package_id,
        service_category=booking.service_category,
        booking_type=booking.booking_type,
        sub_category=booking.sub_category,
        title=booking.title,
        form_details=form_details,
        documents=documents,
        payment_rule=booking.payment_rule,
        status=booking.status,
        payment_status=booking.payment_status,
        total_amount=booking.total_amount,
        advance_amount=booking.advance_amount,
        paid_amount=booking.paid_amount,
        remaining_amount=booking.remaining_amount,
        agency_proposal_notes=booking.agency_proposal_notes,
        rejection_reason=booking.rejection_reason,
        agency_reviewed_at=booking.agency_reviewed_at,
        customer_accepted_at=booking.customer_accepted_at,
        created_at=booking.created_at,
        updated_at=booking.updated_at,
        customer_name=booking.user.name if booking.user else None,
        customer_email=booking.user.email if booking.user else None,
        customer_phone=booking.user.phone if booking.user else None,
    )


@router.post("", response_model=BookingResponse, status_code=status.HTTP_201_CREATED)
def create_booking(
    payload: BookingCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    payment_rule = resolve_payment_rule(payload.service_category, payload.booking_type)

    total_amount = float(payload.total_amount or 0.0)
    advance_amount = 0.0
    package = None
    if payload.package_id is not None:
        package = db.query(ServicePackage).filter(ServicePackage.id == payload.package_id).first()
        if not package:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Selected package not found.")
        if total_amount <= 0 and package.price > 0:
            total_amount = package.price
        if payment_rule == "advance":
            advance_amount = package.advance_amount

    if payment_rule == "advance" and advance_amount == 0 and total_amount > 0:
        advance_amount = round(total_amount * 0.3, 2)

    status_value = initial_booking_status(payment_rule, total_amount)
    booking = Booking(
        booking_code=generate_booking_code(payload.service_category),
        user_id=current_user.id,
        package_id=payload.package_id,
        service_category=payload.service_category,
        booking_type=payload.booking_type,
        sub_category=payload.sub_category.strip(),
        title=payload.title.strip(),
        form_details_json=json.dumps(payload.form_details),
        documents_json="[]",
        payment_rule=payment_rule,
        status=status_value,
        payment_status="unpaid",
        total_amount=total_amount,
        advance_amount=advance_amount,
        paid_amount=0.0,
        remaining_amount=total_amount,
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)

    # Trigger notification matrix: new_booking (Customer + Agency) & booking_received (Customer)
    notify_customer_and_agency(
        db,
        event_type="new_booking",
        booking_id=booking.id,
        user_id=current_user.id,
        customer_email=current_user.email,
        customer_phone=current_user.phone,
        customer_subject=f"Booking Received ({booking.booking_code}) — One Piece Agency",
        customer_message=(
            f"Hello {current_user.name},\n\n"
            f"We received your {booking.service_category.title()} request ({booking.booking_code}): {booking.title}.\n"
            f"Current status: {booking.status.replace('_', ' ').title()}.\n"
            f"Amount: INR {booking.total_amount:,.2f}\n\n"
            "Track live updates in your Customer Dashboard at https://onepieceagency.in"
        ),
        notify_customer_email=True,
        notify_customer_whatsapp=True,
        agency_subject=f"New Booking {booking.booking_code} — {booking.service_category.upper()}",
        agency_message=(
            f"NEW BOOKING ALERT ({booking.booking_code})\n"
            f"Customer: {current_user.name} ({current_user.phone} / {current_user.email})\n"
            f"Service: {booking.service_category} ({booking.booking_type}) - {booking.sub_category}\n"
            f"Title: {booking.title}\n"
            f"Total: INR {booking.total_amount:,.2f}\n"
            f"Status: {booking.status}"
        ),
        notify_agency_email=True,
        notify_agency_whatsapp=True,
    )

    return serialize_booking(booking)


@router.get("", response_model=list[BookingResponse])
def list_my_bookings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    bookings = (
        db.query(Booking)
        .filter(Booking.user_id == current_user.id)
        .order_by(Booking.created_at.desc())
        .all()
    )
    return [serialize_booking(b) for b in bookings]


@router.get("/{booking_id}", response_model=BookingResponse)
def get_my_booking(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking or (booking.user_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")
    return serialize_booking(booking)


@router.post("/{booking_id}/documents", response_model=BookingResponse)
async def upload_booking_document(
    booking_id: int,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking or (booking.user_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    raw = await file.read()
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File exceeds 10 MB upload limit.",
        )

    settings = get_settings()
    upload_dir = Path(settings.UPLOAD_DIR)
    upload_dir.mkdir(parents=True, exist_ok=True)

    original_name = Path(file.filename or "document.bin").name
    ext = Path(original_name).suffix[:12]
    stored_name = f"{booking.booking_code}_{secrets.token_hex(6)}{ext}"
    target = upload_dir / stored_name
    target.write_bytes(raw)

    docs = json.loads(booking.documents_json or "[]")
    docs.append(
        {
            "filename": original_name,
            "stored_name": stored_name,
            "content_type": file.content_type or "application/octet-stream",
            "size_bytes": len(raw),
            "uploaded_at": datetime.now(timezone.utc).isoformat(),
        }
    )
    booking.documents_json = json.dumps(docs)
    db.commit()
    db.refresh(booking)
    return serialize_booking(booking)


@router.get("/{booking_id}/documents/{stored_name}")
def download_booking_document(
    booking_id: int,
    stored_name: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking or (booking.user_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    docs = json.loads(booking.documents_json or "[]")
    matched = next((d for d in docs if d.get("stored_name") == stored_name), None)
    if not matched:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")

    settings = get_settings()
    file_path = Path(settings.UPLOAD_DIR) / Path(stored_name).name
    if not file_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Stored file missing.")

    return FileResponse(
        path=str(file_path),
        filename=matched.get("filename", stored_name),
        media_type=matched.get("content_type", "application/octet-stream"),
    )


@router.post("/{booking_id}/decision", response_model=BookingResponse)
def customer_quotation_decision(
    booking_id: int,
    payload: CustomerQuotationDecisionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == booking_id, Booking.user_id == current_user.id).first()
    if not booking:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    if booking.status != "awaiting_customer_acceptance":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This booking is not awaiting customer quotation acceptance.",
        )

    if payload.accept:
        booking.status = "awaiting_payment"
        booking.customer_accepted_at = datetime.now(timezone.utc)
        if payload.customer_note:
            details = json.loads(booking.form_details_json or "{}")
            details["customer_acceptance_note"] = payload.customer_note
            booking.form_details_json = json.dumps(details)
        db.commit()
        db.refresh(booking)

        due_label = (
            f"Advance INR {booking.advance_amount:,.2f}"
            if booking.payment_rule == "advance"
            else f"Full amount INR {booking.total_amount:,.2f}"
        )
        notify_customer_and_agency(
            db,
            event_type="customer_accepted_quotation",
            booking_id=booking.id,
            user_id=current_user.id,
            customer_email=current_user.email,
            customer_phone=current_user.phone,
            customer_subject=f"Quotation Accepted ({booking.booking_code}) — Proceed to Payment",
            customer_message=(
                f"Thank you {current_user.name}! You accepted the quotation for {booking.booking_code}.\n"
                f"Please complete {due_label} via Razorpay in your dashboard to confirm."
            ),
            notify_customer_email=True,
            notify_customer_whatsapp=False,
            agency_subject=f"Customer Accepted Quotation — {booking.booking_code}",
            agency_message=(
                f"Customer {current_user.name} ({current_user.phone}) ACCEPTED quotation for {booking.booking_code}.\n"
                f"Awaiting Razorpay payment ({due_label})."
            ),
            notify_agency_email=True,
            notify_agency_whatsapp=True,
        )
    else:
        booking.status = "changes_requested"
        if payload.customer_note:
            details = json.loads(booking.form_details_json or "{}")
            details["customer_change_request"] = payload.customer_note
            booking.form_details_json = json.dumps(details)
        db.commit()
        db.refresh(booking)

        notify_customer_and_agency(
            db,
            event_type="customer_requested_changes",
            booking_id=booking.id,
            user_id=current_user.id,
            agency_subject=f"Changes Requested — {booking.booking_code}",
            agency_message=(
                f"Customer {current_user.name} requested changes on {booking.booking_code}.\n"
                f"Note: {payload.customer_note or 'No note provided'}"
            ),
            notify_agency_email=True,
            notify_agency_whatsapp=True,
        )

    return serialize_booking(booking)
