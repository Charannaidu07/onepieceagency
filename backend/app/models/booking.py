from datetime import datetime, timezone
from sqlalchemy import BigInteger, Boolean, CheckConstraint, DateTime, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..db.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Booking(Base):
    __tablename__ = "bookings"
    __table_args__ = (
        CheckConstraint("quoted_amount_paise >= 0", name="ck_booking_quoted_nonneg"),
        CheckConstraint("paid_amount_paise >= 0", name="ck_booking_paid_nonneg"),
        CheckConstraint("remaining_amount_paise >= 0", name="ck_booking_rem_nonneg"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    reference_code: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    customer_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"), nullable=False, index=True)
    service_id: Mapped[int] = mapped_column(ForeignKey("services.id"), nullable=False, index=True)
    package_id: Mapped[int | None] = mapped_column(ForeignKey("packages.id"), nullable=True)

    booking_mode: Mapped[str] = mapped_column(String(30), nullable=False, default="standard")  # standard|package|customized|inspection|appointment
    title: Mapped[str] = mapped_column(String(200), nullable=False)

    # Snapshot of service/package configuration so future catalog edits never mutate historical records
    service_snapshot_json: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    contact_info_json: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    billing_info_json: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    service_address_json: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)

    preferred_date: Mapped[str] = mapped_column(String(20), nullable=False, default="")
    preferred_time_slot: Mapped[str] = mapped_column(String(40), nullable=False, default="")
    special_instructions: Mapped[str] = mapped_column(Text, nullable=False, default="")
    shipment_or_pnr_ref: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    tracking_note: Mapped[str] = mapped_column(Text, nullable=False, default="")
    delivery_link: Mapped[str] = mapped_column(String(500), nullable=False, default="")

    # Integer paise
    quoted_amount_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    tax_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    discount_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    advance_amount_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    paid_amount_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    remaining_amount_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)

    # Separate statuses
    booking_status: Mapped[str] = mapped_column(String(40), nullable=False, default="REQUEST_SUBMITTED", index=True)
    quotation_status: Mapped[str] = mapped_column(String(40), nullable=False, default="NONE")
    payment_status: Mapped[str] = mapped_column(String(40), nullable=False, default="UNPAID", index=True)
    fulfillment_status: Mapped[str] = mapped_column(String(40), nullable=False, default="PENDING")

    agency_accepted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    customer_accepted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    cancellation_reason: Mapped[str] = mapped_column(Text, nullable=False, default="")
    rejection_reason: Mapped[str] = mapped_column(Text, nullable=False, default="")
    payment_due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="bookings")
    form_responses = relationship("BookingFormResponse", back_populates="booking", cascade="all, delete-orphan")
    attachments = relationship("BookingAttachment", back_populates="booking", cascade="all, delete-orphan")
    status_history = relationship("BookingStatusHistory", back_populates="booking", cascade="all, delete-orphan", order_by="BookingStatusHistory.created_at")
    quotations = relationship("Quotation", back_populates="booking", cascade="all, delete-orphan", order_by="Quotation.version")
    installments = relationship("PaymentInstallment", back_populates="booking", cascade="all, delete-orphan")
    payments = relationship("Payment", back_populates="booking", cascade="all, delete-orphan")
    invoices = relationship("Invoice", back_populates="booking", cascade="all, delete-orphan")
    assignments = relationship("Assignment", back_populates="booking", cascade="all, delete-orphan")
    appointments = relationship("Appointment", back_populates="booking", cascade="all, delete-orphan")


class BookingFormResponse(Base):
    __tablename__ = "booking_form_responses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    booking_id: Mapped[int] = mapped_column(ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False, index=True)
    responses_json: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    booking = relationship("Booking", back_populates="form_responses")


class BookingAttachment(Base):
    __tablename__ = "booking_attachments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    booking_id: Mapped[int] = mapped_column(ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False, index=True)
    file_upload_id: Mapped[int] = mapped_column(ForeignKey("file_uploads.id", ondelete="CASCADE"), nullable=False)
    attachment_kind: Mapped[str] = mapped_column(String(40), nullable=False, default="customer_reference")  # customer_reference|ticket|invoice|delivery
    uploaded_by_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    booking = relationship("Booking", back_populates="attachments")
    file_upload = relationship("FileUpload")


class BookingStatusHistory(Base):
    __tablename__ = "booking_status_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    booking_id: Mapped[int] = mapped_column(ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False, index=True)
    from_status: Mapped[str] = mapped_column(String(40), nullable=False, default="")
    to_status: Mapped[str] = mapped_column(String(40), nullable=False)
    actor_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    note: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    booking = relationship("Booking", back_populates="status_history")


class Quotation(Base):
    __tablename__ = "quotations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    quotation_number: Mapped[str] = mapped_column(String(40), unique=True, index=True, nullable=False)
    booking_id: Mapped[int] = mapped_column(ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False, index=True)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)

    subtotal_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    discount_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    tax_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    total_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    advance_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    remaining_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)

    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    terms: Mapped[str] = mapped_column(Text, nullable=False, default="")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")

    agency_accepted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    customer_accepted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    # DRAFT | SENT | ACCEPTED | REJECTED | CHANGES_REQUESTED | WITHDRAWN | EXPIRED | SUPERSEDED
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="DRAFT", index=True)
    locked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    booking = relationship("Booking", back_populates="quotations")
    items = relationship("QuotationItem", back_populates="quotation", cascade="all, delete-orphan")
    acceptances = relationship("QuotationAcceptance", back_populates="quotation", cascade="all, delete-orphan")


class QuotationItem(Base):
    __tablename__ = "quotation_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    quotation_id: Mapped[int] = mapped_column(ForeignKey("quotations.id", ondelete="CASCADE"), nullable=False, index=True)
    description: Mapped[str] = mapped_column(String(255), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    unit_price_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    line_total_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)

    quotation = relationship("Quotation", back_populates="items")


class QuotationAcceptance(Base):
    __tablename__ = "quotation_acceptances"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    quotation_id: Mapped[int] = mapped_column(ForeignKey("quotations.id", ondelete="CASCADE"), nullable=False, index=True)
    quotation_version: Mapped[int] = mapped_column(Integer, nullable=False)
    actor_role: Mapped[str] = mapped_column(String(20), nullable=False)  # agency | customer
    actor_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    decision: Mapped[str] = mapped_column(String(30), nullable=False)  # ACCEPTED | REJECTED | CHANGES_REQUESTED
    note: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    quotation = relationship("Quotation", back_populates="acceptances")
