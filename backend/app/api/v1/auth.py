from datetime import timedelta
import secrets
from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session
from ...core.config import get_settings
from ...core.rate_limit import rate_limit
from ...core.security import (
    create_access_token,
    ensure_aware,
    generate_otp,
    generate_token,
    get_current_user,
    hash_password,
    sha256_hex,
    utcnow,
    verify_csrf_if_cookie_used,
    verify_password,
)
from ...db.session import get_db
from ...integrations.google.oauth import verify_google_token
from ...models.system import NotificationConsent
from ...models.user import (
    AuthSession,
    OAuthAccount,
    PasswordResetToken,
    User,
    VerificationToken,
)
from ...schemas.v1 import (
    ForgotPasswordIn,
    GoogleOAuthIn,
    LoginIn,
    RegisterIn,
    ResetPasswordIn,
    UserOut,
    VerifyEmailIn,
)
from ...tasks.notifications import enqueue_notification

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _issue_session_cookies(response: Response, db: Session, user: User, request: Request) -> str:
    settings = get_settings()
    access_token = create_access_token(user.id, user.role)
    raw_refresh = generate_token(48)
    csrf_token = generate_token(24)

    db.add(
        AuthSession(
            user_id=user.id,
            refresh_token_hash=sha256_hex(raw_refresh),
            user_agent=(request.headers.get("user-agent") or "")[:250],
            ip_address=request.client.host if request.client else "",
            expires_at=utcnow() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        )
    )
    db.commit()

    response.set_cookie(
        key="opa_refresh_token",
        value=raw_refresh,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        path="/api/v1/auth",
    )
    response.set_cookie(
        key="opa_csrf_token",
        value=csrf_token,
        httponly=False,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        path="/",
    )
    return access_token


@router.post("/register", status_code=status.HTTP_201_CREATED, dependencies=[Depends(rate_limit("register", 10, 60))])
def register(payload: RegisterIn, request: Request, response: Response, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered.")

    user = User(
        name=payload.name.strip(),
        phone=payload.phone.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        role="customer",
        is_verified=False,
        is_active=True,
        whatsapp_opt_in=payload.whatsapp_opt_in,
    )
    db.add(user)
    db.flush()

    db.add(NotificationConsent(user_id=user.id, whatsapp_opted_in=payload.whatsapp_opt_in, email_opted_in=True))

    otp = generate_otp()
    raw_token = generate_token(32)
    db.add(
        VerificationToken(
            user_id=user.id,
            otp_hash=sha256_hex(otp),
            token_hash=sha256_hex(raw_token),
            expires_at=utcnow() + timedelta(minutes=20),
        )
    )
    db.commit()
    db.refresh(user)

    settings = get_settings()
    verify_url = f"{settings.FRONTEND_URL}/verify-email?token={raw_token}&email={email}"
    enqueue_notification(
        db,
        event_type="email_verification",
        channel="email",
        recipient_type="customer",
        recipient=user.email,
        subject="Verify your One Piece Agency account",
        message=(
            f"Welcome {user.name}!\n\n"
            f"Your verification OTP is: {otp} (valid for 20 minutes).\n"
            f"Verification link: {verify_url}"
        ),
        user_id=user.id,
        dedup_scope=raw_token[:12],
    )

    access_token = _issue_session_cookies(response, db, user, request)
    return {"access_token": access_token, "token_type": "bearer", "user": UserOut.model_validate(user)}


@router.post("/login", dependencies=[Depends(rate_limit("login", 12, 60))])
def login(payload: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email, User.deleted_at.is_(None)).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is disabled.")

    access_token = _issue_session_cookies(response, db, user, request)
    return {"access_token": access_token, "token_type": "bearer", "user": UserOut.model_validate(user)}


@router.post("/google")
def google_login(payload: GoogleOAuthIn, request: Request, response: Response, db: Session = Depends(get_db)):
    info = verify_google_token(payload.id_token)
    oauth_row = (
        db.query(OAuthAccount)
        .filter(OAuthAccount.provider == "google", OAuthAccount.provider_account_id == info["sub"])
        .first()
    )
    if oauth_row:
        user = oauth_row.user
        if not user or user.deleted_at is not None:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is no longer available.")
        if not user.is_active:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is disabled.")
        if info["email_verified"] and not user.is_verified:
            user.is_verified = True
            db.commit()
    else:
        user = db.query(User).filter(User.email == info["email"], User.deleted_at.is_(None)).first()
        if not user:
            user = User(
                name=info["name"],
                phone=(payload.phone or "").strip(),
                email=info["email"],
                password_hash=None,
                role="customer",
                is_verified=info["email_verified"],
                is_active=True,
            )
            db.add(user)
            db.flush()
            db.add(NotificationConsent(user_id=user.id, whatsapp_opted_in=True, email_opted_in=True))
        else:
            if not user.is_active:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is disabled.")
            if info["email_verified"] and not user.is_verified:
                user.is_verified = True
        db.add(OAuthAccount(user_id=user.id, provider="google", provider_account_id=info["sub"]))
        db.commit()
        db.refresh(user)

    access_token = _issue_session_cookies(response, db, user, request)
    return {"access_token": access_token, "token_type": "bearer", "user": UserOut.model_validate(user)}


@router.post("/refresh", dependencies=[Depends(verify_csrf_if_cookie_used)])
def refresh_session(
    request: Request,
    response: Response,
    opa_refresh_token: str | None = Cookie(default=None),
    db: Session = Depends(get_db),
):
    if not opa_refresh_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing refresh token cookie.")

    token_hash = sha256_hex(opa_refresh_token)
    session_row = db.query(AuthSession).filter(AuthSession.refresh_token_hash == token_hash).first()
    if not session_row or session_row.revoked_at is not None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh session revoked or invalid.")
    if ensure_aware(session_row.expires_at) < utcnow():
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh session expired.")

    user = db.query(User).filter(User.id == session_row.user_id, User.deleted_at.is_(None)).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User unavailable.")

    # Rotate refresh token
    session_row.revoked_at = utcnow()
    db.commit()

    access_token = _issue_session_cookies(response, db, user, request)
    return {"access_token": access_token, "token_type": "bearer", "user": UserOut.model_validate(user)}


@router.post("/logout", dependencies=[Depends(verify_csrf_if_cookie_used)])
def logout(
    response: Response,
    opa_refresh_token: str | None = Cookie(default=None),
    db: Session = Depends(get_db),
):
    if opa_refresh_token:
        row = db.query(AuthSession).filter(AuthSession.refresh_token_hash == sha256_hex(opa_refresh_token)).first()
        if row and row.revoked_at is None:
            row.revoked_at = utcnow()
            db.commit()
    response.delete_cookie("opa_refresh_token", path="/api/v1/auth")
    response.delete_cookie("opa_csrf_token", path="/")
    return {"message": "Logged out successfully."}


@router.post("/verify-email", response_model=UserOut, dependencies=[Depends(rate_limit("verify", 15, 60))])
def verify_email(payload: VerifyEmailIn, db: Session = Depends(get_db)):
    now = utcnow()
    vt = None
    if payload.token:
        vt = (
            db.query(VerificationToken)
            .filter(
                VerificationToken.token_hash == sha256_hex(payload.token.strip()),
                VerificationToken.consumed_at.is_(None),
            )
            .first()
        )
        if not vt or ensure_aware(vt.expires_at) < now:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired verification token.")
        user = db.query(User).filter(User.id == vt.user_id).first()
    elif payload.email and payload.otp:
        user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found.")
        vt = (
            db.query(VerificationToken)
            .filter(
                VerificationToken.user_id == user.id,
                VerificationToken.otp_hash == sha256_hex(payload.otp.strip()),
                VerificationToken.consumed_at.is_(None),
            )
            .order_by(VerificationToken.created_at.desc())
            .first()
        )
        if not vt or ensure_aware(vt.expires_at) < now:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired OTP.")
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Provide token or email + OTP.")

    vt.consumed_at = now
    user.is_verified = True
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)


@router.post("/resend-verification", dependencies=[Depends(rate_limit("resend", 5, 60))])
def resend_verification(payload: ForgotPasswordIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if not user:
        return {"message": "If that account exists, a verification code has been sent."}
    if user.is_verified:
        return {"message": "Account is already verified."}

    otp = generate_otp()
    raw_token = generate_token(32)
    db.add(
        VerificationToken(
            user_id=user.id,
            otp_hash=sha256_hex(otp),
            token_hash=sha256_hex(raw_token),
            expires_at=utcnow() + timedelta(minutes=20),
        )
    )
    db.commit()

    settings = get_settings()
    verify_url = f"{settings.FRONTEND_URL}/verify-email?token={raw_token}&email={user.email}"
    enqueue_notification(
        db,
        event_type="email_verification",
        channel="email",
        recipient_type="customer",
        recipient=user.email,
        subject="Your New One Piece Agency Verification OTP",
        message=f"OTP: {otp}\nVerification Link: {verify_url}",
        user_id=user.id,
        dedup_scope=raw_token[:12],
    )
    return {"message": "Verification OTP dispatched."}


@router.post("/forgot-password", dependencies=[Depends(rate_limit("forgot", 5, 60))])
def forgot_password(payload: ForgotPasswordIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower().strip(), User.deleted_at.is_(None)).first()
    if user:
        reset_code = generate_otp()
        db.add(
            PasswordResetToken(
                user_id=user.id,
                token_hash=sha256_hex(reset_code),
                expires_at=utcnow() + timedelta(minutes=20),
            )
        )
        db.commit()

        settings = get_settings()
        enqueue_notification(
            db,
            event_type="password_reset",
            channel="email",
            recipient_type="customer",
            recipient=user.email,
            subject="Password Reset — One Piece Agency",
            message=(
                f"Hello {user.name},\n\n"
                f"Your password reset code is: {reset_code}\n"
                f"Reset URL: {settings.FRONTEND_URL}/reset-password?email={user.email}"
            ),
            user_id=user.id,
            dedup_scope=secrets.token_hex(6),
        )
    return {"message": "If an account exists for that email, reset instructions have been sent."}


@router.post("/reset-password", dependencies=[Depends(rate_limit("reset", 8, 60))])
def reset_password(payload: ResetPasswordIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower().strip(), User.deleted_at.is_(None)).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid reset request.")

    row = (
        db.query(PasswordResetToken)
        .filter(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.token_hash == sha256_hex(payload.token.strip()),
            PasswordResetToken.consumed_at.is_(None),
        )
        .order_by(PasswordResetToken.created_at.desc())
        .first()
    )
    if not row or ensure_aware(row.expires_at) < utcnow():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset code.")

    row.consumed_at = utcnow()
    user.password_hash = hash_password(payload.new_password)
    # Revoke all existing sessions on password reset
    db.query(AuthSession).filter(AuthSession.user_id == user.id, AuthSession.revoked_at.is_(None)).update(
        {"revoked_at": utcnow()}
    )
    db.commit()
    return {"message": "Password reset successfully. Please sign in with your new password."}


@router.get("/me", response_model=UserOut)
def auth_me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)
