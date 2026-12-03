from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from ...core.security import get_current_user, utcnow
from ...db.session import get_db
from ...models.user import User, UserAddress
from ...schemas.v1 import AddressIn, ProfilePatchIn, UserOut

router = APIRouter(tags=["Customer Profile & Addresses"])


@router.get("/users/me", response_model=UserOut)
def get_profile(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


@router.patch("/users/me", response_model=UserOut)
def patch_profile(
    payload: ProfilePatchIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.name is not None:
        current_user.name = payload.name.strip()
    if payload.phone is not None:
        current_user.phone = payload.phone.strip()
    if payload.whatsapp_opt_in is not None:
        current_user.whatsapp_opt_in = payload.whatsapp_opt_in
    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.post("/users/me/delete-request")
def request_account_deletion(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == "admin":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Primary administrator cannot self-delete.")
    current_user.deletion_requested_at = utcnow()
    db.commit()
    return {"message": "Account deletion request recorded."}


@router.get("/addresses")
def list_addresses(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.query(UserAddress).filter(UserAddress.user_id == current_user.id).order_by(UserAddress.is_default.desc()).all()
    return [
        {
            "id": a.id,
            "label": a.label,
            "line1": a.line1,
            "line2": a.line2,
            "landmark": a.landmark,
            "city": a.city,
            "state": a.state,
            "pin_code": a.pin_code,
            "is_default": a.is_default,
        }
        for a in rows
    ]


@router.post("/addresses", status_code=status.HTTP_201_CREATED)
def create_address(
    payload: AddressIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.is_default:
        db.query(UserAddress).filter(UserAddress.user_id == current_user.id).update({"is_default": False})
    addr = UserAddress(
        user_id=current_user.id,
        label=payload.label.strip(),
        line1=payload.line1.strip(),
        line2=payload.line2.strip(),
        landmark=payload.landmark.strip(),
        city=payload.city.strip(),
        state=payload.state.strip(),
        pin_code=payload.pin_code.strip(),
        is_default=payload.is_default,
    )
    db.add(addr)
    db.commit()
    db.refresh(addr)
    return {"id": addr.id, "label": addr.label, "line1": addr.line1, "city": addr.city, "pin_code": addr.pin_code, "is_default": addr.is_default}


@router.patch("/addresses/{address_id}")
def patch_address(
    address_id: int,
    payload: AddressIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    addr = db.query(UserAddress).filter(UserAddress.id == address_id, UserAddress.user_id == current_user.id).first()
    if not addr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Address not found.")
    if payload.is_default:
        db.query(UserAddress).filter(UserAddress.user_id == current_user.id).update({"is_default": False})
    addr.label = payload.label.strip()
    addr.line1 = payload.line1.strip()
    addr.line2 = payload.line2.strip()
    addr.landmark = payload.landmark.strip()
    addr.city = payload.city.strip()
    addr.state = payload.state.strip()
    addr.pin_code = payload.pin_code.strip()
    addr.is_default = payload.is_default
    db.commit()
    db.refresh(addr)
    return {"id": addr.id, "label": addr.label, "line1": addr.line1, "city": addr.city, "pin_code": addr.pin_code, "is_default": addr.is_default}


@router.delete("/addresses/{address_id}")
def delete_address(
    address_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    addr = db.query(UserAddress).filter(UserAddress.id == address_id, UserAddress.user_id == current_user.id).first()
    if not addr:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Address not found.")
    db.delete(addr)
    db.commit()
    return {"deleted": True}
