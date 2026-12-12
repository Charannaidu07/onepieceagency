from google.oauth2 import id_token as google_id_token
from google.auth.transport import requests as google_requests
from fastapi import HTTPException, status
from ...core.config import get_settings


def verify_google_token(token: str) -> dict:
    settings = get_settings()
    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google OAuth is not configured (missing GOOGLE_CLIENT_ID).",
        )
    try:
        info = google_id_token.verify_oauth2_token(
            token,
            google_requests.Request(),
            settings.GOOGLE_CLIENT_ID,
            clock_skew_in_seconds=60,
        )
        email = info.get("email")
        if not email:
            raise ValueError("Google token does not contain email")
        return {
            "sub": info["sub"],
            "email": email.lower().strip(),
            "name": info.get("name") or email.split("@")[0],
            "email_verified": bool(info.get("email_verified", True)),
        }
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid Google OAuth token: {exc}",
        ) from exc
