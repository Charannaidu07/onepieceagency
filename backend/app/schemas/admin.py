from datetime import datetime
from pydantic import BaseModel, Field


class PackageCreateUpdate(BaseModel):
    category: str = Field(pattern="^(tickets|tours|events|logistics)$")
    sub_category: str = Field(min_length=2, max_length=80)
    title: str = Field(min_length=2, max_length=180)
    description: str = ""
    price: float = Field(ge=0)
    advance_amount: float = Field(default=0.0, ge=0)
    duration_or_unit: str = ""
    highlights: list[str] = Field(default_factory=list)
    is_customizable: bool = False
    is_active: bool = True


class PackageResponse(BaseModel):
    id: int
    category: str
    sub_category: str
    title: str
    description: str
    price: float
    advance_amount: float
    duration_or_unit: str
    highlights: list[str]
    is_customizable: bool
    is_active: bool
    created_at: datetime


class SettingUpdateItem(BaseModel):
    key: str
    value: str
    description: str | None = None


class ManualNotificationRequest(BaseModel):
    user_id: int | None = None
    booking_id: int | None = None
    channel: str = Field(pattern="^(email|whatsapp|both)$")
    recipient_email: str = ""
    recipient_phone: str = ""
    subject: str = "Update from One Piece Agency"
    message: str = Field(min_length=2, max_length=4000)


class NotificationLogResponse(BaseModel):
    id: int
    booking_id: int | None
    user_id: int | None
    event_type: str
    channel: str
    recipient_type: str
    recipient: str
    subject: str
    message: str
    status: str
    provider_message_id: str
    error_message: str
    created_at: datetime

    model_config = {"from_attributes": True}
