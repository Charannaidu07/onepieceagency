from datetime import datetime, timezone
from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Booking(Base):
    __tablename__ = "bookings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    booking_code: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    package_id: Mapped[int | None] = mapped_column(ForeignKey("service_packages.id"), nullable=True)

    service_category: Mapped[str] = mapped_column(String(30), nullable=False, index=True)  # tickets | tours | events | logistics
    booking_type: Mapped[str] = mapped_column(String(30), nullable=False)  # booking_form | package | customized
    sub_category: Mapped[str] = mapped_column(String(80), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)

    # Full structured form payload & uploaded doc metadata as JSON
    form_details_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    documents_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")

    # Rules: full | advance | full_after_approval
    payment_rule: Mapped[str] = mapped_column(String(30), nullable=False)

    # Workflow status:
    # pending_agency_review | awaiting_customer_acceptance | changes_requested | awaiting_payment | advance_paid | confirmed | rejected | cancelled
    status: Mapped[str] = mapped_column(String(40), nullable=False, default="awaiting_payment", index=True)

    # Payment status: unpaid | partial | paid | refunded
    payment_status: Mapped[str] = mapped_column(String(30), nullable=False, default="unpaid", index=True)

    total_amount: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    advance_amount: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    paid_amount: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    remaining_amount: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)

    agency_proposal_notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    rejection_reason: Mapped[str] = mapped_column(Text, nullable=False, default="")

    agency_reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    customer_accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="bookings")
    payments = relationship("Payment", back_populates="booking", cascade="all, delete-orphan")
    notifications = relationship("NotificationLog", back_populates="booking", cascade="all, delete-orphan")
