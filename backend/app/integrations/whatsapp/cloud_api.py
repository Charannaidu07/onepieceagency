import hashlib
import hmac
import re
import httpx
from ...core.config import get_settings


class WhatsAppCloudService:
    @staticmethod
    def normalize_phone(phone: str) -> str:
        digits = re.sub(r"\D", "", phone or "")
        if len(digits) == 10:
            digits = f"91{digits}"
        return digits

    @staticmethod
    def verify_webhook_signature(raw_body: bytes, signature_header: str) -> bool:
        settings = get_settings()
        if not settings.META_APP_SECRET or not signature_header.startswith("sha256="):
            return False
        provided = signature_header.split("sha256=", 1)[1]
        expected = hmac.new(settings.META_APP_SECRET.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, provided)

    @classmethod
    def send_message(
        cls,
        *,
        to_phone: str,
        body_text: str,
        template_name: str = "",
        template_params: list[str] | None = None,
    ) -> tuple[str, str, str]:
        """
        Send via Meta WhatsApp Business Cloud API.
        Returns (status, provider_message_id, detail).
        Never falsely marks dry-run/unconfigured messages as SENT.
        """
        settings = get_settings()
        digits = cls.normalize_phone(to_phone)
        if not digits:
            return "FAILED", "", "Missing recipient phone number"

        if settings.NOTIFICATION_DRY_RUN or not settings.WHATSAPP_ACCESS_TOKEN or not settings.WHATSAPP_PHONE_NUMBER_ID:
            return (
                "DRY_RUN" if settings.NOTIFICATION_DRY_RUN else "PENDING",
                "",
                "Dry-run mode active or WhatsApp Cloud API credentials not configured",
            )

        url = f"https://graph.facebook.com/{settings.META_GRAPH_API_VERSION}/{settings.WHATSAPP_PHONE_NUMBER_ID}/messages"
        if template_name:
            payload = {
                "messaging_product": "whatsapp",
                "to": digits,
                "type": "template",
                "template": {
                    "name": template_name,
                    "language": {"code": "en"},
                    "components": [
                        {
                            "type": "body",
                            "parameters": [{"type": "text", "text": p} for p in (template_params or [])],
                        }
                    ] if template_params else [],
                },
            }
        else:
            payload = {
                "messaging_product": "whatsapp",
                "to": digits,
                "type": "text",
                "text": {"preview_url": False, "body": body_text},
            }

        try:
            resp = httpx.post(
                url,
                headers={"Authorization": f"Bearer {settings.WHATSAPP_ACCESS_TOKEN}", "Content-Type": "application/json"},
                json=payload,
                timeout=10.0,
            )
            if 200 <= resp.status_code < 300:
                data = resp.json()
                msgs = data.get("messages") or []
                msg_id = str(msgs[0].get("id", "")) if msgs else ""
                return "SENT", msg_id, resp.text
            return "FAILED", "", f"HTTP {resp.status_code}: {resp.text}"
        except Exception as exc:
            return "FAILED", "", str(exc)
