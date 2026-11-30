from google.oauth2 import id_token as google_id_token
from google.auth.transport import requests as google_requests
from fastapi import HTTPException, status
from ..config import get_settings


def verify_google_id_token(token: str) -> dict:
    settings = get_settings()
    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google login is not configured on the server (missing GOOGLE_CLIENT_ID).",
        )
    try:
        info = google_id_token.verify_oauth2_token(
            token,
            google_requests.Request(),
            settings.GOOGLE_CLIENT_ID,
        )
        if not info.get("email"):
            raise ValueError("Google token did not include an email address.")
        return {
            "sub": info["sub"],
            "email": info["email"].lower(),
            "name": info.get("name") or info["email"].split("@")[0],
            "email_verified": bool(info.get("email_verified", True)),
        }
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid Google ID token: {exc}",
        ) from exc
