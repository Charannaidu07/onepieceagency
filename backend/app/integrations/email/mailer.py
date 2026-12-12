from email.message import EmailMessage
import html
import smtplib
import httpx
from ...services.messaging_config import get_runtime_messaging_config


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
    config: dict | None = None,
) -> tuple[str, str, str]:
    """
    Send email via HTTPS providers first (Google Apps Script Webhook, Resend, Brevo - works on Render free tier),
    then fallback to SMTP (for VPS / paid Render / local).
    Returns (status, provider_message_id, detail).
    """
    cfg = config or get_runtime_messaging_config()
    if not to_email:
        return "FAILED", "", "Missing recipient email"

    if cfg["dry_run"]:
        return "DRY_RUN", "", "Notification dry-run mode is enabled"

    rendered_html = html_body or render_branded_email(subject, text_body.splitlines())

    # 1. HTTPS Google Apps Script / Custom Webhook Relay (Port 443 — sends from onepieceagency95@gmail.com)
    if cfg.get("email_webhook_url"):
        try:
            resp = httpx.post(
                cfg["email_webhook_url"],
                json={
                    "to": to_email,
                    "subject": subject,
                    "text": text_body,
                    "html": rendered_html,
                    "secret": cfg.get("email_webhook_secret", ""),
                },
                follow_redirects=True,
                timeout=18.0,
            )
            if 200 <= resp.status_code < 300:
                content_type = (resp.headers.get("content-type") or "").lower()
                if "json" in content_type:
                    data = resp.json()
                    if data.get("ok", True):
                        return "SENT", str(data.get("id", "apps-script")), resp.text[:500]
                    return "FAILED", "", str(data.get("error") or resp.text[:400])
                if "accounts.google.com" in str(resp.url) or "<title>Google" in resp.text:
                    return "FAILED", "", "Apps Script URL requires 'Who has access: Anyone' deployment setting."
                return "SENT", "webhook-accepted", resp.text[:300]
            return "FAILED", "", f"Webhook HTTP {resp.status_code}: {resp.text[:300]}"
        except Exception as exc:
            return "FAILED", "", str(exc)

    # 2. Resend HTTPS API (Port 443)
    if cfg.get("resend_api_key"):
        try:
            payload = {
                "from": cfg["email_from"],
                "to": [to_email],
                "subject": subject,
                "text": text_body,
                "html": rendered_html,
            }
            resp = httpx.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {cfg['resend_api_key']}", "Content-Type": "application/json"},
                json=payload,
                timeout=12.0,
            )
            if 200 <= resp.status_code < 300:
                return "SENT", str(resp.json().get("id", "")), resp.text
            return "FAILED", "", f"Resend HTTP {resp.status_code}: {resp.text}"
        except Exception as exc:
            return "FAILED", "", str(exc)

    # 3. Brevo HTTPS API (Port 443 — works with single verified Gmail sender)
    if cfg.get("brevo_api_key"):
        try:
            sender_email = cfg.get("smtp_user") or "onepieceagency95@gmail.com"
            resp = httpx.post(
                "https://api.brevo.com/v3/smtp/email",
                headers={"api-key": cfg["brevo_api_key"], "Content-Type": "application/json"},
                json={
                    "sender": {"name": "One Piece Agency", "email": sender_email},
                    "to": [{"email": to_email}],
                    "subject": subject,
                    "textContent": text_body,
                    "htmlContent": rendered_html,
                },
                timeout=12.0,
            )
            if 200 <= resp.status_code < 300:
                return "SENT", str(resp.json().get("messageId", "brevo")), resp.text
            return "FAILED", "", f"Brevo HTTP {resp.status_code}: {resp.text}"
        except Exception as exc:
            return "FAILED", "", str(exc)

    # 4. Direct SMTP (works on VPS / Paid Render / Localhost; blocked on Render Free Tier)
    if cfg.get("smtp_host") and cfg.get("smtp_user") and cfg.get("smtp_password"):
        try:
            from_header = cfg["email_from"]
            if "gmail.com" in cfg["smtp_host"].lower() and cfg["smtp_user"] and "noreply@" in from_header.lower():
                from_header = f"One Piece Agency <{cfg['smtp_user']}>"

            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = from_header or cfg["smtp_user"]
            msg["To"] = to_email
            msg["Reply-To"] = cfg["smtp_user"]
            msg.set_content(text_body)
            msg.add_alternative(rendered_html, subtype="html")

            port = int(cfg["smtp_port"] or 587)
            if port == 465:
                with smtplib.SMTP_SSL(cfg["smtp_host"], port, timeout=12) as server:
                    server.login(cfg["smtp_user"], cfg["smtp_password"])
                    server.send_message(msg)
            else:
                with smtplib.SMTP(cfg["smtp_host"], port, timeout=12) as server:
                    server.ehlo()
                    if cfg["smtp_use_tls"]:
                        server.starttls()
                        server.ehlo()
                    server.login(cfg["smtp_user"], cfg["smtp_password"])
                    server.send_message(msg)
            return "SENT", f"smtp:{cfg['smtp_user']}", f"Accepted by {cfg['smtp_host']}:{port}"
        except OSError as exc:
            if getattr(exc, "errno", None) == 101:
                return (
                    "FAILED",
                    "",
                    "SMTP port 587/465 is blocked by Render Free Tier ([Errno 101]). Configure Google Apps Script Relay URL or Brevo/Resend API Key above.",
                )
            return "FAILED", "", str(exc)
        except Exception as exc:
            return "FAILED", "", str(exc)

    return "PENDING", "", "Configure Google Apps Script Webhook URL, Brevo API key, or Resend API key in Admin > WhatsApp & Email."
