from datetime import datetime
from typing import Any
from pydantic import BaseModel, EmailStr, Field


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=8, max_length=30)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    whatsapp_opt_in: bool = True


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class GoogleOAuthIn(BaseModel):
    id_token: str
    phone: str | None = None


class VerifyEmailIn(BaseModel):
    email: EmailStr | None = None
    otp: str | None = None
    token: str | None = None


class ForgotPasswordIn(BaseModel):
    email: EmailStr


class ResetPasswordIn(BaseModel):
    email: EmailStr
    token: str
    new_password: str = Field(min_length=8, max_length=128)


class ProfilePatchIn(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, min_length=8, max_length=30)
    whatsapp_opt_in: bool | None = None


class AddressIn(BaseModel):
    label: str = "Home"
    line1: str = Field(min_length=3, max_length=255)
    line2: str = ""
    landmark: str = ""
    city: str = "Kurnool"
    state: str = "Andhra Pradesh"
    pin_code: str = Field(min_length=5, max_length=12)
    is_default: bool = False


class ContactEnquiryIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=8, max_length=30)
    email: EmailStr
    subject: str = Field(min_length=2, max_length=180)
    message: str = Field(min_length=5, max_length=3000)


class BookingCreateIn(BaseModel):
    service_id: int
    package_id: int | None = None
    booking_mode: str = Field(default="standard", pattern="^(standard|package|customized|inspection|appointment)$")
    title: str = Field(min_length=2, max_length=200)
    preferred_date: str = ""
    preferred_time_slot: str = ""
    contact_info: dict[str, Any] = Field(default_factory=dict)
    billing_info: dict[str, Any] = Field(default_factory=dict)
    service_address: dict[str, Any] = Field(default_factory=dict)
    special_instructions: str = ""
    form_responses: dict[str, Any] = Field(default_factory=dict)


class BookingCancelIn(BaseModel):
    reason: str = Field(min_length=2, max_length=500)


class BookingRescheduleIn(BaseModel):
    preferred_date: str
    preferred_time_slot: str
    note: str = ""


class QuotationItemIn(BaseModel):
    description: str = Field(min_length=2, max_length=255)
    quantity: int = Field(ge=1, default=1)
    unit_price_paise: int = Field(ge=0)


class QuotationCreateIn(BaseModel):
    booking_id: int
    items: list[QuotationItemIn] = Field(min_length=1)
    discount_paise: int = Field(ge=0, default=0)
    tax_paise: int = Field(ge=0, default=0)
    advance_paise: int = Field(ge=0, default=0)
    terms: str = ""
    notes: str = ""
    send_immediately: bool = True


class QuotationDecisionIn(BaseModel):
    note: str = ""


class CreatePaymentOrderIn(BaseModel):
    booking_id: int
    payment_type: str = Field(default="auto", pattern="^(auto|full|advance|balance|inspection)$")


class VerifyPaymentIn(BaseModel):
    booking_id: int
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str
    method: str = ""


class RefundCreateIn(BaseModel):
    amount_paise: int | None = Field(default=None, gt=0)
    reason: str = "Refund requested"


class ReviewCreateIn(BaseModel):
    booking_id: int
    rating: int = Field(ge=1, le=5)
    comment: str = ""


class AdminBookingAcceptIn(BaseModel):
    quoted_amount_paise: int | None = Field(default=None, ge=0)
    advance_amount_paise: int | None = Field(default=None, ge=0)
    note: str = ""


class AdminBookingRejectIn(BaseModel):
    reason: str = Field(min_length=2, max_length=500)


class AdminAssignIn(BaseModel):
    worker_id: int | None = None
    vendor_id: int | None = None
    appointment_date: str = ""
    time_slot: str = ""
    notes: str = ""


class AdminTransitionIn(BaseModel):
    to_status: str
    shipment_or_pnr_ref: str | None = None
    tracking_note: str | None = None
    delivery_link: str | None = None
    note: str = ""


class CategoryCRUDIn(BaseModel):
    name: str
    slug: str
    description: str = ""
    icon: str = "Sparkles"
    sort_order: int = 0
    is_active: bool = True
    is_featured: bool = True
    seo_title: str = ""
    seo_description: str = ""


class ServiceCRUDIn(BaseModel):
    category_id: int
    subcategory_id: int | None = None
    name: str
    slug: str
    description: str = ""
    pricing_model: str = "fixed"
    payment_policy: str = "full"
    workflow_type: str = "standard"
    base_price_paise: int = Field(ge=0, default=0)
    starting_price_paise: int = Field(ge=0, default=0)
    inspection_fee_paise: int = Field(ge=0, default=0)
    advance_percentage: int = Field(ge=0, le=100, default=0)
    is_demo_price: bool = False
    duration_minutes: int = 60
    service_area_note: str = "Kurnool - 518001"
    terms_and_conditions: str = ""
    cancellation_policy: str = ""
    is_active: bool = True
    is_featured: bool = False


class ServicePatchIn(BaseModel):
    category_id: int | None = None
    subcategory_id: int | None = None
    name: str | None = None
    slug: str | None = None
    description: str | None = None
    pricing_model: str | None = None
    payment_policy: str | None = None
    workflow_type: str | None = None
    base_price_paise: int | None = Field(default=None, ge=0)
    starting_price_paise: int | None = Field(default=None, ge=0)
    inspection_fee_paise: int | None = Field(default=None, ge=0)
    advance_percentage: int | None = Field(default=None, ge=0, le=100)
    is_demo_price: bool | None = None
    duration_minutes: int | None = None
    service_area_note: str | None = None
    terms_and_conditions: str | None = None
    cancellation_policy: str | None = None
    is_active: bool | None = None
    is_featured: bool | None = None


class FormFieldIn(BaseModel):
    field_key: str
    label: str
    field_type: str
    placeholder: str = ""
    options_json: list[str] = Field(default_factory=list)
    is_required: bool = False
    sort_order: int = 0


class PackageCRUDIn(BaseModel):
    service_id: int
    name: str
    slug: str
    description: str = ""
    destination_or_scope: str = ""
    duration_label: str = ""
    days_count: int = 1
    nights_count: int = 0
    price_paise: int = Field(ge=0, default=0)
    advance_percentage: int = Field(ge=0, le=100, default=0)
    max_group_size: int = 20
    is_customizable: bool = False
    is_demo_price: bool = False
    is_featured: bool = False
    is_active: bool = True


class PackagePatchIn(BaseModel):
    name: str | None = None
    slug: str | None = None
    description: str | None = None
    destination_or_scope: str | None = None
    duration_label: str | None = None
    days_count: int | None = None
    nights_count: int | None = None
    price_paise: int | None = Field(default=None, ge=0)
    advance_percentage: int | None = Field(default=None, ge=0, le=100)
    max_group_size: int | None = None
    is_customizable: bool | None = None
    is_demo_price: bool | None = None
    is_featured: bool | None = None
    is_active: bool | None = None


class ContactEnquiryPatchIn(BaseModel):
    status: str = Field(pattern="^(OPEN|IN_PROGRESS|RESOLVED)$")
    reply_message: str = ""


class WorkerCRUDIn(BaseModel):
    name: str
    phone: str
    email: str = ""
    specialization: str
    service_areas_json: list[str] = Field(default_factory=list)
    availability_note: str = "Mon-Sun 8AM-8PM"
    experience_years: int = 1
    is_verified: bool = True
    is_active: bool = True
    internal_notes: str = ""


class VendorCRUDIn(BaseModel):
    name: str
    phone: str
    email: str = ""
    specialization: str
    service_areas_json: list[str] = Field(default_factory=list)
    agreed_charge_paise: int = Field(ge=0, default=0)
    is_verified: bool = True
    is_active: bool = True
    internal_notes: str = ""


class ServiceAreaIn(BaseModel):
    pin_code: str
    city: str
    district: str = "Kurnool"
    state: str = "Andhra Pradesh"
    surcharge_paise: int = Field(ge=0, default=0)
    is_active: bool = True


class AvailabilitySlotIn(BaseModel):
    slot_label: str
    start_time: str
    end_time: str
    capacity: int = Field(ge=1, default=3)
    is_holiday: bool = False
    holiday_date: str = ""
    is_active: bool = True


class SettingIn(BaseModel):
    key: str
    value: str
    description: str = ""
    is_public: bool = True


class MessagingConfigIn(BaseModel):
    dry_run: bool = False
    email_webhook_url: str = ""
    email_webhook_secret: str = ""
    brevo_api_key: str = ""
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 587
    smtp_user: str = "onepieceagency95@gmail.com"
    smtp_password: str = ""
    smtp_use_tls: bool = True
    email_from: str = "One Piece Agency <onepieceagency95@gmail.com>"
    agency_email_recipients: str = "onepieceagency95@gmail.com"
    resend_api_key: str = ""
    whatsapp_access_token: str = ""
    whatsapp_phone_number_id: str = ""
    whatsapp_agency_recipients: str = "919581397831,917337475787"


class TestEmailIn(BaseModel):
    to_email: EmailStr | None = None


class UserOut(BaseModel):
    id: int
    name: str
    phone: str
    email: str
    role: str
    is_verified: bool
    is_active: bool
    whatsapp_opt_in: bool
    created_at: datetime

    model_config = {"from_attributes": True}
