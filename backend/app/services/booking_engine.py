from datetime import datetime, timezone
import re
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from ..models import (
    AuditLog,
    Booking,
    BookingStatusHistory,
    Package,
    Service,
    ServiceFormField,
)


ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "REQUEST_SUBMITTED": {"UNDER_REVIEW", "QUOTATION_SENT", "PAYMENT_PENDING", "CONFIRMED", "REJECTED", "CANCELLED"},
    "UNDER_REVIEW": {"QUOTATION_SENT", "PAYMENT_PENDING", "CONFIRMED", "REJECTED", "CANCELLED"},
    "QUOTATION_SENT": {"CUSTOMER_ACCEPTED", "UNDER_REVIEW", "QUOTATION_SENT", "REJECTED", "CANCELLED"},
    "CUSTOMER_ACCEPTED": {"PAYMENT_PENDING", "CONFIRMED", "CANCELLED"},
    "PAYMENT_PENDING": {"ADVANCE_PAID", "CONFIRMED", "CANCELLED"},
    "ADVANCE_PAID": {"PAYMENT_PENDING", "CONFIRMED", "ASSIGNED", "IN_PROGRESS", "CANCELLED"},
    "CONFIRMED": {"ASSIGNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"},
    "ASSIGNED": {"IN_PROGRESS", "COMPLETED", "CANCELLED"},
    "IN_PROGRESS": {"COMPLETED", "CANCELLED"},
    "COMPLETED": set(),
    "CANCELLED": set(),
    "REJECTED": set(),
}


def generate_booking_reference(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    count = db.query(Booking).count() + 1
    while True:
        candidate = f"OPA-{year}-{count:06d}"
        if not db.query(Booking).filter(Booking.reference_code == candidate).first():
            return candidate
        count += 1


def validate_dynamic_responses(fields: list[ServiceFormField], responses: dict) -> dict:
    cleaned = {}
    for field in fields:
        val = responses.get(field.field_key)
        is_empty = val is None or val == "" or (isinstance(val, list) and len(val) == 0)
        if field.is_required and is_empty:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Missing required field: {field.label}",
            )
        if is_empty:
            continue

        if field.field_type == "number":
            try:
                num = float(val)
                if num < 0:
                    raise ValueError("negative")
                cleaned[field.field_key] = int(num) if num.is_integer() else num
            except (TypeError, ValueError) as exc:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=f"Field '{field.label}' must be a valid non-negative number.",
                ) from exc
        elif field.field_type == "email":
            if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", str(val).strip()):
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=f"Field '{field.label}' must be a valid email address.",
                )
            cleaned[field.field_key] = str(val).strip()
        elif field.field_type == "phone":
            digits = re.sub(r"\D", "", str(val))
            if len(digits) < 10:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=f"Field '{field.label}' must be a valid phone number.",
                )
            cleaned[field.field_key] = str(val).strip()
        elif field.field_type in ("dropdown", "radio") and field.options_json:
            if str(val) not in [str(o) for o in field.options_json]:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=f"Invalid selection for '{field.label}'.",
                )
            cleaned[field.field_key] = str(val)
        elif field.field_type in ("multi_select", "checkbox"):
            if not isinstance(val, list):
                val = [val]
            cleaned[field.field_key] = [str(v) for v in val]
        else:
            cleaned[field.field_key] = str(val).strip()
    return cleaned


def build_service_snapshot(service: Service, package: Package | None) -> dict:
    return {
        "service_id": service.id,
        "service_name": service.name,
        "service_slug": service.slug,
        "pricing_model": service.pricing_model,
        "payment_policy": service.payment_policy,
        "workflow_type": service.workflow_type,
        "base_price_paise": service.base_price_paise,
        "inspection_fee_paise": service.inspection_fee_paise,
        "advance_percentage": service.advance_percentage,
        "terms_and_conditions": service.terms_and_conditions,
        "cancellation_policy": service.cancellation_policy,
        "package_id": package.id if package else None,
        "package_name": package.name if package else None,
        "package_price_paise": package.price_paise if package else None,
        "form_fields_snapshot": [
            {
                "field_key": f.field_key,
                "label": f.label,
                "field_type": f.field_type,
                "is_required": f.is_required,
            }
            for f in service.form_fields
        ],
    }


def transition_booking(
    db: Session,
    booking: Booking,
    to_status: str,
    actor_user_id: int | None,
    note: str = "",
) -> None:
    current = booking.booking_status
    if to_status == current:
        return
    allowed = ALLOWED_TRANSITIONS.get(current, set())
    if to_status not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid booking state transition: {current} -> {to_status}",
        )
    booking.booking_status = to_status
    db.add(
        BookingStatusHistory(
            booking_id=booking.id,
            from_status=current,
            to_status=to_status,
            actor_user_id=actor_user_id,
            note=note,
        )
    )


def record_audit(
    db: Session,
    *,
    actor_user_id: int | None,
    action: str,
    entity_type: str,
    entity_id: str | int,
    details: dict | None = None,
    ip_address: str = "",
) -> None:
    db.add(
        AuditLog(
            actor_user_id=actor_user_id,
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id),
            details_json=details or {},
            ip_address=ip_address,
        )
    )


def compute_booking_due_paise(booking: Booking, requested_type: str = "auto") -> tuple[int, str]:
    if booking.booking_status in ("CANCELLED", "REJECTED", "COMPLETED"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Booking is {booking.booking_status}.")

    policy = booking.service_snapshot_json.get("payment_policy", "full")
    if policy in ("advance", "full_after_approval") and booking.booking_status in (
        "REQUEST_SUBMITTED",
        "UNDER_REVIEW",
        "QUOTATION_SENT",
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Agency review and customer acceptance must be completed before payment.",
        )

    if policy == "full_after_approval" and not (booking.agency_accepted and booking.customer_accepted):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Both agency and customer must accept the current quotation before payment.",
        )

    if booking.remaining_amount_paise <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No balance due on this booking.")

    if policy == "advance" and booking.paid_amount_paise == 0 and requested_type != "full":
        adv = booking.advance_amount_paise
        if adv <= 0:
            pct = int(booking.service_snapshot_json.get("advance_percentage", 30) or 30)
            adv = (booking.quoted_amount_paise * pct) // 100
        due = min(max(adv, 100), booking.remaining_amount_paise)
        return due, "advance"

    if booking.paid_amount_paise > 0:
        return booking.remaining_amount_paise, "balance"
    return booking.remaining_amount_paise, "full"
