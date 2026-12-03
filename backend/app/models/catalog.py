from datetime import datetime, timezone
from sqlalchemy import BigInteger, Boolean, DateTime, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..db.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Category(Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    icon: Mapped[str] = mapped_column(String(60), nullable=False, default="Sparkles")
    image_url: Mapped[str] = mapped_column(String(500), nullable=False, default="")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    seo_title: Mapped[str] = mapped_column(String(180), nullable=False, default="")
    seo_description: Mapped[str] = mapped_column(String(320), nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    subcategories = relationship("Subcategory", back_populates="category", cascade="all, delete-orphan")
    services = relationship("Service", back_populates="category", cascade="all, delete-orphan")


class Subcategory(Base):
    __tablename__ = "subcategories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id", ondelete="CASCADE"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    slug: Mapped[str] = mapped_column(String(140), unique=True, index=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    category = relationship("Category", back_populates="subcategories")


class Service(Base):
    __tablename__ = "services"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id", ondelete="CASCADE"), nullable=False, index=True)
    subcategory_id: Mapped[int | None] = mapped_column(ForeignKey("subcategories.id", ondelete="SET NULL"), nullable=True, index=True)
    name: Mapped[str] = mapped_column(String(180), nullable=False)
    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    images_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)

    # fixed | starting | custom_quote | hourly | per_person | per_unit | inspection
    pricing_model: Mapped[str] = mapped_column(String(30), nullable=False, default="fixed")
    # full | advance | full_after_approval | inspection_then_quote
    payment_policy: Mapped[str] = mapped_column(String(40), nullable=False, default="full")
    workflow_type: Mapped[str] = mapped_column(String(40), nullable=False, default="standard")

    # Integer paise (never float)
    base_price_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    starting_price_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    inspection_fee_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    advance_percentage: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_demo_price: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=60)
    service_area_note: Mapped[str] = mapped_column(String(255), nullable=False, default="Kurnool - 518001")
    terms_and_conditions: Mapped[str] = mapped_column(Text, nullable=False, default="")
    cancellation_policy: Mapped[str] = mapped_column(Text, nullable=False, default="")

    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    seo_title: Mapped[str] = mapped_column(String(180), nullable=False, default="")
    seo_description: Mapped[str] = mapped_column(String(320), nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    category = relationship("Category", back_populates="services")
    form_fields = relationship("ServiceFormField", back_populates="service", cascade="all, delete-orphan", order_by="ServiceFormField.sort_order")
    packages = relationship("Package", back_populates="service", cascade="all, delete-orphan")


class ServiceFormField(Base):
    __tablename__ = "service_form_fields"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    service_id: Mapped[int] = mapped_column(ForeignKey("services.id", ondelete="CASCADE"), nullable=False, index=True)
    field_key: Mapped[str] = mapped_column(String(80), nullable=False)
    label: Mapped[str] = mapped_column(String(140), nullable=False)
    # text|number|date|time|dropdown|multi_select|checkbox|radio|address|textarea|file|image|email|phone
    field_type: Mapped[str] = mapped_column(String(30), nullable=False, default="text")
    placeholder: Mapped[str] = mapped_column(String(180), nullable=False, default="")
    options_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    validation_json: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    is_required: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    service = relationship("Service", back_populates="form_fields")


class ServiceArea(Base):
    __tablename__ = "service_areas"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    pin_code: Mapped[str] = mapped_column(String(12), unique=True, index=True, nullable=False)
    city: Mapped[str] = mapped_column(String(120), nullable=False)
    district: Mapped[str] = mapped_column(String(120), nullable=False, default="Kurnool")
    state: Mapped[str] = mapped_column(String(120), nullable=False, default="Andhra Pradesh")
    surcharge_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class Package(Base):
    __tablename__ = "packages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    service_id: Mapped[int] = mapped_column(ForeignKey("services.id", ondelete="CASCADE"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(180), nullable=False)
    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    destination_or_scope: Mapped[str] = mapped_column(String(180), nullable=False, default="")
    duration_label: Mapped[str] = mapped_column(String(80), nullable=False, default="")
    days_count: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    nights_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    price_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    advance_percentage: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    max_group_size: Mapped[int] = mapped_column(Integer, nullable=False, default=20)
    is_customizable: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_demo_price: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    metadata_json: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    images_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    service = relationship("Service", back_populates="packages")
    items = relationship("PackageItem", back_populates="package", cascade="all, delete-orphan")


class PackageItem(Base):
    __tablename__ = "package_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    package_id: Mapped[int] = mapped_column(ForeignKey("packages.id", ondelete="CASCADE"), nullable=False, index=True)
    item_type: Mapped[str] = mapped_column(String(30), nullable=False, default="included")  # included | excluded | itinerary
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    detail: Mapped[str] = mapped_column(Text, nullable=False, default="")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    package = relationship("Package", back_populates="items")


class CateringMenu(Base):
    __tablename__ = "catering_menus"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    diet_type: Mapped[str] = mapped_column(String(30), nullable=False, default="veg")  # veg | non_veg | mixed
    meal_type: Mapped[str] = mapped_column(String(40), nullable=False, default="lunch")
    price_per_person_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    min_guests: Mapped[int] = mapped_column(Integer, nullable=False, default=50)
    is_demo_price: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    items = relationship("CateringMenuItem", back_populates="menu", cascade="all, delete-orphan")


class CateringMenuItem(Base):
    __tablename__ = "catering_menu_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    menu_id: Mapped[int] = mapped_column(ForeignKey("catering_menus.id", ondelete="CASCADE"), nullable=False, index=True)
    food_category: Mapped[str] = mapped_column(String(80), nullable=False)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    is_veg: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    menu = relationship("CateringMenu", back_populates="items")
