import secrets
from fastapi import HTTPException, status


PAYMENT_RULE_MATRIX = {
    ("tickets", "booking_form"): "full",
    ("tours", "package"): "full",
    ("tours", "customized"): "advance",
    ("events", "package"): "full",
    ("events", "customized"): "full_after_approval",
    ("logistics", "booking_form"): "full",
}


def resolve_payment_rule(service_category: str, booking_type: str) -> str:
    rule = PAYMENT_RULE_MATRIX.get((service_category, booking_type))
    if not rule:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported booking combination: {service_category} / {booking_type}",
        )
    return rule


def initial_booking_status(payment_rule: str, total_amount: float) -> str:
    if payment_rule in ("advance", "full_after_approval"):
        return "pending_agency_review"
    if total_amount > 0:
        return "awaiting_payment"
    return "pending_agency_review"


def generate_booking_code(service_category: str) -> str:
    prefix_map = {
        "tickets": "OPA-TKT",
        "tours": "OPA-TUR",
        "events": "OPA-EVT",
        "logistics": "OPA-LOG",
    }
    prefix = prefix_map.get(service_category, "OPA-BKG")
    suffix = secrets.token_hex(3).upper()
    return f"{prefix}-{suffix}"


def determine_order_payment_details(booking, requested_type: str = "auto") -> tuple[float, str]:
    """Return (amount_inr, payment_type) allowed for the booking's current workflow state."""
    if booking.status in ("rejected", "cancelled"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot pay for a {booking.status} booking.",
        )

    if booking.payment_rule in ("advance", "full_after_approval") and booking.status in (
        "pending_agency_review",
        "awaiting_customer_acceptance",
        "changes_requested",
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Both agency review and customer quotation acceptance are required before payment.",
        )

    if booking.remaining_amount <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No remaining balance due on this booking.",
        )

    if booking.payment_rule == "advance" and booking.paid_amount == 0:
        if requested_type == "full":
            return round(booking.remaining_amount, 2), "full"
        due = booking.advance_amount if booking.advance_amount > 0 else round(booking.total_amount * 0.3, 2)
        due = min(due, booking.remaining_amount)
        return round(due, 2), "advance"

    if booking.paid_amount > 0:
        return round(booking.remaining_amount, 2), "balance"

    return round(booking.remaining_amount, 2), "full"
