from datetime import datetime
from pydantic import BaseModel, Field


class CreateOrderRequest(BaseModel):
    booking_id: int
    payment_type: str = Field(default="auto", pattern="^(auto|full|advance|balance)$")


class CreateOrderResponse(BaseModel):
    order_id: str
    amount_paise: int
    amount_inr: float
    currency: str
    key_id: str
    payment_type: str
    receipt_number: str
    booking_code: str
    customer_name: str
    customer_email: str
    customer_phone: str


class VerifyPaymentRequest(BaseModel):
    booking_id: int
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str
    method: str = ""


class PaymentResponse(BaseModel):
    id: int
    booking_id: int
    user_id: int
    razorpay_order_id: str
    razorpay_payment_id: str | None
    amount: float
    currency: str
    payment_type: str
    method: str
    status: str
    receipt_number: str
    refund_id: str | None
    refund_amount: float
    paid_at: datetime | None
    created_at: datetime

    model_config = {"from_attributes": True}


class RefundRequest(BaseModel):
    refund_amount: float | None = Field(default=None, gt=0)
    reason: str = ""
