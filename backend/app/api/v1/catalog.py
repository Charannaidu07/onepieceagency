from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from ...core.config import get_settings
from ...db.session import get_db
from ...models import (
    Appointment,
    AvailabilitySlot,
    Category,
    CateringMenu,
    ContactEnquiry,
    Package,
    Review,
    Service,
    ServiceArea,
    SystemSetting,
)
from ...schemas.v1 import ContactEnquiryIn
from ...tasks.notifications import dispatch_event_notifications

router = APIRouter(tags=["Public Catalog"])


def _serialize_service(s: Service) -> dict:
    return {
        "id": s.id,
        "category_id": s.category_id,
        "subcategory_id": s.subcategory_id,
        "name": s.name,
        "slug": s.slug,
        "description": s.description,
        "images": s.images_json,
        "pricing_model": s.pricing_model,
        "payment_policy": s.payment_policy,
        "workflow_type": s.workflow_type,
        "base_price_paise": s.base_price_paise,
        "starting_price_paise": s.starting_price_paise,
        "inspection_fee_paise": s.inspection_fee_paise,
        "advance_percentage": s.advance_percentage,
        "is_demo_price": s.is_demo_price,
        "duration_minutes": s.duration_minutes,
        "service_area_note": s.service_area_note,
        "terms_and_conditions": s.terms_and_conditions,
        "cancellation_policy": s.cancellation_policy,
        "is_active": s.is_active,
        "is_featured": s.is_featured,
        "seo_title": s.seo_title,
        "seo_description": s.seo_description,
    }


def _serialize_package(p: Package) -> dict:
    return {
        "id": p.id,
        "service_id": p.service_id,
        "name": p.name,
        "slug": p.slug,
        "description": p.description,
        "destination_or_scope": p.destination_or_scope,
        "duration_label": p.duration_label,
        "days_count": p.days_count,
        "nights_count": p.nights_count,
        "price_paise": p.price_paise,
        "advance_percentage": p.advance_percentage,
        "max_group_size": p.max_group_size,
        "is_customizable": p.is_customizable,
        "is_demo_price": p.is_demo_price,
        "images": p.images_json,
        "is_featured": p.is_featured,
        "items": [
            {"id": i.id, "item_type": i.item_type, "title": i.title, "detail": i.detail}
            for i in sorted(p.items, key=lambda x: x.sort_order)
        ],
    }


@router.get("/categories")
def list_categories(db: Session = Depends(get_db)):
    cats = db.query(Category).filter(Category.is_active.is_(True)).order_by(Category.sort_order.asc()).all()
    return [
        {
            "id": c.id,
            "name": c.name,
            "slug": c.slug,
            "description": c.description,
            "icon": c.icon,
            "is_featured": c.is_featured,
            "subcategories": [
                {"id": sc.id, "name": sc.name, "slug": sc.slug}
                for sc in sorted(c.subcategories, key=lambda x: x.sort_order)
                if sc.is_active
            ],
        }
        for c in cats
    ]


@router.get("/categories/{slug}")
def get_category(slug: str, db: Session = Depends(get_db)):
    c = db.query(Category).filter(Category.slug == slug, Category.is_active.is_(True)).first()
    if not c:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")
    services = [
        _serialize_service(s)
        for s in sorted(c.services, key=lambda x: x.sort_order)
        if s.is_active
    ]
    return {
        "id": c.id,
        "name": c.name,
        "slug": c.slug,
        "description": c.description,
        "icon": c.icon,
        "seo_title": c.seo_title,
        "seo_description": c.seo_description,
        "subcategories": [
            {"id": sc.id, "name": sc.name, "slug": sc.slug}
            for sc in sorted(c.subcategories, key=lambda x: x.sort_order)
            if sc.is_active
        ],
        "services": services,
    }


@router.get("/services")
def list_services(
    category: str | None = Query(default=None),
    q: str | None = Query(default=None),
    featured: bool | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(Service).filter(Service.is_active.is_(True))
    if category:
        cat = db.query(Category).filter(Category.slug == category).first()
        if cat:
            query = query.filter(Service.category_id == cat.id)
    if featured is not None:
        query = query.filter(Service.is_featured.is_(featured))
    if q:
        like_q = f"%{q.strip()}%"
        query = query.filter(Service.name.ilike(like_q) | Service.description.ilike(like_q))
    items = query.order_by(Service.sort_order.asc()).all()
    return [_serialize_service(s) for s in items]


@router.get("/services/{slug}")
def get_service(slug: str, db: Session = Depends(get_db)):
    s = db.query(Service).filter(Service.slug == slug, Service.is_active.is_(True)).first()
    if not s:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service not found.")
    data = _serialize_service(s)
    data["form_fields"] = [
        {
            "id": f.id,
            "field_key": f.field_key,
            "label": f.label,
            "field_type": f.field_type,
            "placeholder": f.placeholder,
            "options": f.options_json,
            "is_required": f.is_required,
            "sort_order": f.sort_order,
        }
        for f in s.form_fields
    ]
    data["packages"] = [_serialize_package(p) for p in s.packages if p.is_active]
    return data


@router.get("/services/{service_id}/form")
def get_service_form(service_id: int, db: Session = Depends(get_db)):
    s = db.query(Service).filter(Service.id == service_id, Service.is_active.is_(True)).first()
    if not s:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service not found.")
    return {
        "service_id": s.id,
        "service_name": s.name,
        "fields": [
            {
                "id": f.id,
                "field_key": f.field_key,
                "label": f.label,
                "field_type": f.field_type,
                "placeholder": f.placeholder,
                "options": f.options_json,
                "is_required": f.is_required,
                "sort_order": f.sort_order,
            }
            for f in s.form_fields
        ],
    }


@router.get("/packages")
def list_packages(
    featured: bool | None = Query(default=None),
    service_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(Package).filter(Package.is_active.is_(True))
    if featured is not None:
        query = query.filter(Package.is_featured.is_(featured))
    if service_id is not None:
        query = query.filter(Package.service_id == service_id)
    return [_serialize_package(p) for p in query.order_by(Package.sort_order.asc()).all()]


@router.get("/packages/{package_id}")
def get_package(package_id: int, db: Session = Depends(get_db)):
    p = db.query(Package).filter(Package.id == package_id, Package.is_active.is_(True)).first()
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Package not found.")
    return _serialize_package(p)


@router.get("/availability")
def get_availability(date: str | None = Query(default=None), db: Session = Depends(get_db)):
    slots = db.query(AvailabilitySlot).filter(AvailabilitySlot.is_active.is_(True)).all()
    holiday = any(s.is_holiday and s.holiday_date == date for s in slots) if date else False
    result = []
    for slot in slots:
        if slot.is_holiday:
            continue
        booked = 0
        if date:
            booked = (
                db.query(Appointment)
                .filter(
                    Appointment.appointment_date == date,
                    Appointment.time_slot == slot.slot_label,
                    Appointment.status.in_(["SCHEDULED", "RESCHEDULED"]),
                )
                .count()
            )
        result.append(
            {
                "id": slot.id,
                "slot_label": slot.slot_label,
                "start_time": slot.start_time,
                "end_time": slot.end_time,
                "capacity": slot.capacity,
                "booked_count": booked,
                "available": (not holiday) and (booked < slot.capacity),
            }
        )
    return {"date": date, "is_holiday": holiday, "slots": result}


@router.get("/service-areas")
def list_service_areas(pin_code: str | None = Query(default=None), db: Session = Depends(get_db)):
    query = db.query(ServiceArea).filter(ServiceArea.is_active.is_(True))
    if pin_code:
        query = query.filter(ServiceArea.pin_code == pin_code.strip())
    areas = query.order_by(ServiceArea.pin_code.asc()).all()
    return [
        {
            "id": a.id,
            "pin_code": a.pin_code,
            "city": a.city,
            "district": a.district,
            "state": a.state,
            "surcharge_paise": a.surcharge_paise,
        }
        for a in areas
    ]


@router.get("/catering-menus")
def list_catering_menus(db: Session = Depends(get_db)):
    menus = db.query(CateringMenu).filter(CateringMenu.is_active.is_(True)).all()
    return [
        {
            "id": m.id,
            "name": m.name,
            "diet_type": m.diet_type,
            "meal_type": m.meal_type,
            "price_per_person_paise": m.price_per_person_paise,
            "min_guests": m.min_guests,
            "is_demo_price": m.is_demo_price,
            "items": [{"id": i.id, "food_category": i.food_category, "name": i.name, "is_veg": i.is_veg} for i in m.items],
        }
        for m in menus
    ]


@router.get("/reviews")
def list_approved_reviews(db: Session = Depends(get_db)):
    reviews = db.query(Review).filter(Review.is_approved.is_(True)).order_by(Review.created_at.desc()).limit(20).all()
    return [
        {
            "id": r.id,
            "service_id": r.service_id,
            "rating": r.rating,
            "comment": r.comment,
            "created_at": r.created_at,
        }
        for r in reviews
    ]


@router.get("/public-config")
def public_config(db: Session = Depends(get_db)):
    settings = get_settings()
    rows = db.query(SystemSetting).filter(SystemSetting.is_public.is_(True)).all()
    return {
        "google_client_id": settings.GOOGLE_CLIENT_ID,
        "razorpay_key_id": settings.RAZORPAY_KEY_ID,
        "razorpay_mode": settings.RAZORPAY_MODE,
        "settings": {r.key: r.value for r in rows},
    }


@router.post("/contact", status_code=status.HTTP_201_CREATED)
def submit_contact_enquiry(payload: ContactEnquiryIn, db: Session = Depends(get_db)):
    row = ContactEnquiry(
        name=payload.name.strip(),
        phone=payload.phone.strip(),
        email=payload.email.lower().strip(),
        subject=payload.subject.strip(),
        message=payload.message.strip(),
    )
    db.add(row)
    db.commit()
    db.refresh(row)

    dispatch_event_notifications(
        db,
        event_type="contact_acknowledgment",
        booking_id=None,
        user_id=None,
        customer_email=row.email,
        customer_phone=row.phone,
        customer_subject="We Received Your Enquiry — One Piece Agency",
        customer_message=f"Hello {row.name},\nThank you for contacting One Piece Agency regarding '{row.subject}'. Our Kurnool team will respond shortly.",
        agency_subject=f"New Contact Enquiry: {row.subject}",
        agency_message=f"From: {row.name} ({row.phone} / {row.email})\nMessage: {row.message}",
        notify_customer_whatsapp=False,
        dedup_scope=f"contact_{row.id}",
    )
    return {"id": row.id, "message": "Enquiry submitted successfully."}
