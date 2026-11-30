from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from ..auth import (
    create_access_token,
    generate_otp,
    generate_token,
    get_current_user,
    hash_password,
    verify_google_id_token,
    verify_password,
)
from ..config import get_settings
from ..database import get_db
from ..models.user import User
from ..notifications import dispatch_email
from ..schemas.auth import (
    AuthResponse,
    ForgotPasswordRequest,
    GoogleLoginRequest,
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    ResendOTPRequest,
    ResetPasswordRequest,
    UserResponse,
    VerifyEmailRequest,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _ensure_aware(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    otp = generate_otp()
    token = generate_token()
    user = User(
        name=payload.name.strip(),
        phone=payload.phone.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        role="customer",
        auth_provider="local",
        is_verified=False,
        otp_code=otp,
        otp_expires_at=_utcnow() + timedelta(minutes=15),
        verification_token=token,
        city=payload.city.strip() or "Kurnool",
        address=payload.address.strip(),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    settings = get_settings()
    verify_link = f"{settings.FRONTEND_URL}/?verify_token={token}&email={email}"
    dispatch_email(
        db,
        booking_id=None,
        user_id=user.id,
        event_type="new_registration",
        recipient_type="customer",
        to_email=user.email,
        subject="Verify your One Piece Agency account",
        message=(
            f"Welcome to One Piece Agency, {user.name}!\n\n"
            f"Your email verification OTP is: {otp} (valid for 15 minutes).\n"
            f"Or click this verification link: {verify_link}\n\n"
            "Run Last Win First • Kurnool (518001)"
        ),
    )

    jwt_token = create_access_token(user.id, user.role)
    return AuthResponse(access_token=jwt_token, user=UserResponse.model_validate(user))


@router.post("/verify-email", response_model=UserResponse)
def verify_email(payload: VerifyEmailRequest, db: Session = Depends(get_db)):
    user = None
    if payload.token:
        user = db.query(User).filter(User.verification_token == payload.token).first()
    elif payload.email and payload.otp:
        user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
        if user:
            exp = _ensure_aware(user.otp_expires_at)
            if user.otp_code != payload.otp.strip() or not exp or exp < _utcnow():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid or expired OTP.",
                )
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide either verification token or email + OTP.",
        )

    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invalid verification request.")

    user.is_verified = True
    user.otp_code = None
    user.otp_expires_at = None
    user.verification_token = None
    db.commit()
    db.refresh(user)
    return UserResponse.model_validate(user)


@router.post("/resend-otp")
def resend_otp(payload: ResendOTPRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found.")
    if user.is_verified:
        return {"message": "Account is already verified."}

    otp = generate_otp()
    token = generate_token()
    user.otp_code = otp
    user.otp_expires_at = _utcnow() + timedelta(minutes=15)
    user.verification_token = token
    db.commit()

    settings = get_settings()
    verify_link = f"{settings.FRONTEND_URL}/?verify_token={token}&email={email}"
    log = dispatch_email(
        db,
        booking_id=None,
        user_id=user.id,
        event_type="new_registration",
        recipient_type="customer",
        to_email=user.email,
        subject="Your One Piece Agency Verification OTP",
        message=(
            f"Hello {user.name},\n\n"
            f"Your new email verification OTP is: {otp} (valid for 15 minutes).\n"
            f"Verification link: {verify_link}"
        ),
    )
    return {"message": "Verification OTP dispatched.", "delivery_status": log.status}


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    jwt_token = create_access_token(user.id, user.role)
    return AuthResponse(access_token=jwt_token, user=UserResponse.model_validate(user))


@router.post("/google", response_model=AuthResponse)
def google_login(payload: GoogleLoginRequest, db: Session = Depends(get_db)):
    info = verify_google_id_token(payload.id_token)
    user = db.query(User).filter(User.email == info["email"]).first()
    if not user:
        user = User(
            name=info["name"],
            phone=(payload.phone or "").strip(),
            email=info["email"],
            password_hash=None,
            role="customer",
            auth_provider="google",
            google_sub=info["sub"],
            is_verified=info["email_verified"],
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    else:
        if not user.google_sub:
            user.google_sub = info["sub"]
        if info["email_verified"] and not user.is_verified:
            user.is_verified = True
        db.commit()
        db.refresh(user)

    jwt_token = create_access_token(user.id, user.role)
    return AuthResponse(access_token=jwt_token, user=UserResponse.model_validate(user))


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()
    if user:
        otp = generate_otp()
        user.reset_token = otp
        user.reset_token_expires_at = _utcnow() + timedelta(minutes=15)
        db.commit()
        dispatch_email(
            db,
            booking_id=None,
            user_id=user.id,
            event_type="password_reset",
            recipient_type="customer",
            to_email=user.email,
            subject="One Piece Agency — Password Reset Code",
            message=(
                f"Hello {user.name},\n\n"
                f"Your password reset OTP code is: {otp}\n"
                "It expires in 15 minutes. Ignore this email if you did not request a reset."
            ),
        )
    return {"message": "If an account exists for that email, a reset code has been sent."}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()
    if not user or not user.reset_token:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid reset request.")

    exp = _ensure_aware(user.reset_token_expires_at)
    if user.reset_token != payload.token_or_otp.strip() or not exp or exp < _utcnow():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset code.")

    user.password_hash = hash_password(payload.new_password)
    user.reset_token = None
    user.reset_token_expires_at = None
    db.commit()
    return {"message": "Password reset successfully. You can now log in."}


@router.post("/logout")
def logout():
    return {"message": "Logged out successfully."}


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return UserResponse.model_validate(current_user)


@router.put("/me", response_model=UserResponse)
def update_me(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.name is not None:
        current_user.name = payload.name.strip()
    if payload.phone is not None:
        current_user.phone = payload.phone.strip()
    if payload.city is not None:
        current_user.city = payload.city.strip()
    if payload.address is not None:
        current_user.address = payload.address.strip()
    db.commit()
    db.refresh(current_user)
    return UserResponse.model_validate(current_user)
