from datetime import datetime
from typing import Any
from pydantic import BaseModel, Field


class BookingCreateRequest(BaseModel):
    service_category: str = Field(pattern="^(tickets|tours|events|logistics)$")
    booking_type: str = Field(pattern="^(booking_form|package|customized)$")
    sub_category: str = Field(min_length=2, max_length=80)
    package_id: int | None = None
    title: str = Field(min_length=2, max_length=200)
    form_details: dict[str, Any] = Field(default_factory=dict)
    total_amount: float = Field(default=0.0, ge=0)


class AgencyReviewRequest(BaseModel):
    action: str = Field(pattern="^(accept|reject|request_changes)$")
    total_amount: float | None = Field(default=None, ge=0)
    advance_amount: float | None = Field(default=None, ge=0)
    proposal_notes: str = ""
    rejection_reason: str = ""


class CustomerQuotationDecisionRequest(BaseModel):
    accept: bool
    customer_note: str = ""


class BookingDocumentItem(BaseModel):
    filename: str
    stored_name: str
    content_type: str
    size_bytes: int
    uploaded_at: str


class BookingResponse(BaseModel):
    id: int
    booking_code: str
    user_id: int
    package_id: int | None
    service_category: str
    booking_type: str
    sub_category: str
    title: str
    form_details: dict[str, Any]
    documents: list[dict[str, Any]]
    payment_rule: str
    status: str
    payment_status: str
    total_amount: float
    advance_amount: float
    paid_amount: float
    remaining_amount: float
    agency_proposal_notes: str
    rejection_reason: str
    agency_reviewed_at: datetime | None
    customer_accepted_at: datetime | None
    created_at: datetime
    updated_at: datetime
    customer_name: str | None = None
    customer_email: str | None = None
    customer_phone: str | None = None
