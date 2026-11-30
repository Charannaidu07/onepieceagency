from datetime import datetime, timezone
from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    booking_id: Mapped[int] = mapped_column(ForeignKey("bookings.id"), nullable=False, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)

    razorpay_order_id: Mapped[str] = mapped_column(String(120), unique=True, index=True, nullable=False)
    razorpay_payment_id: Mapped[str | None] = mapped_column(String(120), unique=True, nullable=True)
    razorpay_signature: Mapped[str | None] = mapped_column(String(255), nullable=True)

    amount: Mapped[float] = mapped_column(Float, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="INR")
    payment_type: Mapped[str] = mapped_column(String(20), nullable=False, default="full")  # full | advance | balance
    method: Mapped[str] = mapped_column(String(40), nullable=False, default="")  # upi | card | netbanking | wallet

    # created | paid | failed | refund_pending | refunded
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="created", index=True)
    receipt_number: Mapped[str] = mapped_column(String(60), unique=True, index=True, nullable=False)

    refund_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
    refund_amount: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    raw_payload_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")

    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    booking = relationship("Booking", back_populates="payments")
    user = relationship("User", back_populates="payments")
