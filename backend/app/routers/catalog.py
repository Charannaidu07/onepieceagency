import json
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from ..config import get_settings
from ..database import get_db
from ..models.package import AgencySetting, ServicePackage
from ..schemas.admin import PackageResponse

router = APIRouter(prefix="/api/catalog", tags=["Catalog"])


def serialize_package(pkg: ServicePackage) -> PackageResponse:
    try:
        highlights = json.loads(pkg.highlights_json or "[]")
    except json.JSONDecodeError:
        highlights = []
    return PackageResponse(
        id=pkg.id,
        category=pkg.category,
        sub_category=pkg.sub_category,
        title=pkg.title,
        description=pkg.description,
        price=pkg.price,
        advance_amount=pkg.advance_amount,
        duration_or_unit=pkg.duration_or_unit,
        highlights=highlights,
        is_customizable=pkg.is_customizable,
        is_active=pkg.is_active,
        created_at=pkg.created_at,
    )


@router.get("/packages", response_model=list[PackageResponse])
def list_active_packages(
    category: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(ServicePackage).filter(ServicePackage.is_active.is_(True))
    if category:
        query = query.filter(ServicePackage.category == category)
    items = query.order_by(ServicePackage.id.asc()).all()
    return [serialize_package(p) for p in items]


@router.get("/public-config")
def get_public_config(db: Session = Depends(get_db)):
    settings = get_settings()
    rows = db.query(AgencySetting).all()
    settings_map = {r.key: r.value for r in rows}
    return {
        "google_client_id": settings.GOOGLE_CLIENT_ID,
        "razorpay_key_id": settings.RAZORPAY_KEY_ID,
        "razorpay_configured": bool(settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET),
        "agency": settings_map,
    }
