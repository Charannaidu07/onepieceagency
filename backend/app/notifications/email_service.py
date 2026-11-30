from email.message import EmailMessage
import smtplib
import httpx
from ..config import get_settings


def send_email(to_email: str, subject: str, body_text: str, html_body: str | None = None) -> tuple[str, str, str]:
    """
    Send an email via Resend (if RESEND_API_KEY is configured) or SMTP.
    Returns (status, provider_message_id, error_message).
    """
    settings = get_settings()
    if not to_email:
        return "failed", "", "Missing recipient email address"

    if settings.RESEND_API_KEY:
        try:
            payload = {
                "from": settings.EMAIL_FROM,
                "to": [to_email],
                "subject": subject,
                "text": body_text,
            }
            if html_body:
                payload["html"] = html_body
            resp = httpx.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {settings.RESEND_API_KEY}",
                    "Content-Type": "application/json",
                },
                json=payload,
                timeout=10.0,
            )
            if 200 <= resp.status_code < 300:
                data = resp.json()
                return "sent", str(data.get("id", "")), ""
            return "failed", "", f"Resend HTTP {resp.status_code}: {resp.text}"
        except Exception as exc:
            return "failed", "", str(exc)

    if settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASS:
        try:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = settings.EMAIL_FROM
            msg["To"] = to_email
            msg.set_content(body_text)
            if html_body:
                msg.add_alternative(html_body, subtype="html")

            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=12) as server:
                if settings.SMTP_USE_TLS:
                    server.starttls()
                server.login(settings.SMTP_USER, settings.SMTP_PASS)
                server.send_message(msg)
            return "sent", "smtp-accepted", ""
        except Exception as exc:
            return "failed", "", str(exc)

    return "skipped_unconfigured", "", "Neither RESEND_API_KEY nor SMTP credentials are configured"
