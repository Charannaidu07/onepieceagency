import re
import httpx
from ..config import get_settings


def normalize_phone_e164_digits(phone: str) -> str:
    digits = re.sub(r"\D", "", phone or "")
    if len(digits) == 10:
        digits = f"91{digits}"
    return digits


def send_whatsapp_message(to_phone: str, message_text: str) -> tuple[str, str, str]:
    """
    Send a WhatsApp message using the official WhatsApp Business Cloud API.
    Returns (status, provider_message_id, error_message).
    """
    settings = get_settings()
    digits = normalize_phone_e164_digits(to_phone)
    if not digits:
        return "failed", "", "Missing recipient phone number"

    if not settings.WHATSAPP_API_TOKEN or not settings.WHATSAPP_PHONE_NUMBER_ID:
        return (
            "skipped_unconfigured",
            "",
            "WHATSAPP_API_TOKEN or WHATSAPP_PHONE_NUMBER_ID is not configured",
        )

    url = (
        f"https://graph.facebook.com/{settings.WHATSAPP_API_VERSION}/"
        f"{settings.WHATSAPP_PHONE_NUMBER_ID}/messages"
    )
    payload = {
        "messaging_product": "whatsapp",
        "to": digits,
        "type": "text",
        "text": {"preview_url": False, "body": message_text},
    }

    try:
        resp = httpx.post(
            url,
            headers={
                "Authorization": f"Bearer {settings.WHATSAPP_API_TOKEN}",
                "Content-Type": "application/json",
            },
            json=payload,
            timeout=10.0,
        )
        if 200 <= resp.status_code < 300:
            data = resp.json()
            msg_id = ""
            messages = data.get("messages") or []
            if messages:
                msg_id = str(messages[0].get("id", ""))
            return "sent", msg_id, ""
        return "failed", "", f"WhatsApp Cloud API HTTP {resp.status_code}: {resp.text}"
    except Exception as exc:
        return "failed", "", str(exc)
