from email.message import EmailMessage
import html
import smtplib
import httpx
from ...core.config import get_settings


def render_branded_email(title: str, body_lines: list[str], cta_label: str = "", cta_url: str = "") -> str:
    safe_title = html.escape(title)
    paragraphs = "".join(
        f'<p style="margin:0 0 12px;color:#E5E7EB;font-size:15px;line-height:1.6;">{html.escape(line)}</p>'
        for line in body_lines
        if line
    )
    cta_html = ""
    if cta_label and cta_url:
        cta_html = (
            f'<div style="margin:24px 0;"><a href="{html.escape(cta_url)}" '
            'style="display:inline-block;padding:12px 24px;border-radius:999px;'
            'background:#D4AF37;color:#08111D;font-weight:700;text-decoration:none;">'
            f"{html.escape(cta_label)}</a></div>"
        )
    return f"""<!doctype html>
<html><body style="margin:0;padding:24px;background:#08111D;font-family:Arial,sans-serif;">
  <div style="max-width:600px;margin:0 auto;background:#111827;border:1px solid #D4AF37;border-radius:16px;padding:28px;">
    <div style="color:#F2D58A;font-size:12px;letter-spacing:2px;font-weight:700;">ONE PIECE AGENCY • RUN LAST WIN FIRST</div>
    <h1 style="color:#FFFFFF;font-size:22px;margin:8px 0 18px;">{safe_title}</h1>
    {paragraphs}
    {cta_html}
    <hr style="border:none;border-top:1px solid #1F2937;margin:24px 0;" />
    <div style="color:#9CA3AF;font-size:12px;">Kurnool, Andhra Pradesh - 518001 • +91 9581397831 / +91 7337475787</div>
  </div>
</body></html>"""


def send_email_message(
    *,
    to_email: str,
    subject: str,
    text_body: str,
    html_body: str | None = None,
) -> tuple[str, str, str]:
    """
    Send email via Resend (primary) or SMTP fallback.
    Returns (status, provider_message_id, detail).
    """
    settings = get_settings()
    if not to_email:
        return "FAILED", "", "Missing recipient email"

    if settings.NOTIFICATION_DRY_RUN:
        return "DRY_RUN", "", "Notification dry-run mode enabled"

    if settings.RESEND_API_KEY:
        try:
            payload = {
                "from": settings.EMAIL_FROM,
                "to": [to_email],
                "subject": subject,
                "text": text_body,
                "html": html_body or render_branded_email(subject, text_body.splitlines()),
            }
            resp = httpx.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {settings.RESEND_API_KEY}", "Content-Type": "application/json"},
                json=payload,
                timeout=10.0,
            )
            if 200 <= resp.status_code < 300:
                return "SENT", str(resp.json().get("id", "")), resp.text
            return "FAILED", "", f"Resend HTTP {resp.status_code}: {resp.text}"
        except Exception as exc:
            return "FAILED", "", str(exc)

    if settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASSWORD:
        try:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = settings.EMAIL_FROM
            msg["To"] = to_email
            msg.set_content(text_body)
            msg.add_alternative(html_body or render_branded_email(subject, text_body.splitlines()), subtype="html")
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=12) as server:
                if settings.SMTP_USE_TLS:
                    server.starttls()
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                server.send_message(msg)
            return "SENT", "smtp-accepted", "Accepted by SMTP server"
        except Exception as exc:
            return "FAILED", "", str(exc)

    return "PENDING", "", "Neither RESEND_API_KEY nor SMTP credentials are configured"
