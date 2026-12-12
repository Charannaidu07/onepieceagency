from sqlalchemy.orm import Session
from ..core.config import get_settings
from ..models.system import SystemSetting

SECRET_SETTING_KEYS = {
    "mail.smtp_password",
    "mail.resend_api_key",
    "mail.brevo_api_key",
    "mail.webhook_secret",
    "wa.access_token",
}


def is_secret_setting_key(key: str) -> bool:
    k = key.lower()
    return key in SECRET_SETTING_KEYS or any(tok in k for tok in ("password", "secret", "token", "api_key"))


def _db_settings_map(db: Session | None) -> dict[str, str]:
    if db is None:
        return {}
    rows = db.query(SystemSetting).all()
    return {r.key: r.value for r in rows}


def get_runtime_messaging_config(db: Session | None = None) -> dict:
    settings = get_settings()
    overrides = _db_settings_map(db)

    dry_run_override = overrides.get("mail.dry_run", "").strip().lower()
    if dry_run_override in ("true", "false"):
        dry_run = dry_run_override == "true"
    else:
        dry_run = settings.NOTIFICATION_DRY_RUN

    resend_api_key = (settings.RESEND_API_KEY or overrides.get("mail.resend_api_key", "")).strip()
    brevo_api_key = (settings.BREVO_API_KEY or overrides.get("mail.brevo_api_key", "")).strip()
    email_webhook_url = (settings.EMAIL_WEBHOOK_URL or overrides.get("mail.webhook_url", "")).strip()
    email_webhook_secret = (settings.EMAIL_WEBHOOK_SECRET or overrides.get("mail.webhook_secret", "")).strip()

    smtp_host = (settings.SMTP_HOST or overrides.get("mail.smtp_host", "")).strip()
    smtp_port_raw = str(overrides.get("mail.smtp_port", "")).strip() or str(settings.SMTP_PORT or 587)
    try:
        smtp_port = int(smtp_port_raw)
    except ValueError:
        smtp_port = 587
    smtp_user = (settings.SMTP_USER or overrides.get("mail.smtp_user", "")).strip()
    smtp_password = (settings.SMTP_PASSWORD or overrides.get("mail.smtp_password", "")).strip()
    tls_override = overrides.get("mail.smtp_use_tls", "").strip().lower()
    smtp_use_tls = (tls_override == "true") if tls_override in ("true", "false") else settings.SMTP_USE_TLS

    email_from = (overrides.get("mail.email_from", "") or settings.EMAIL_FROM).strip()
    if not email_from and smtp_user:
        email_from = f"One Piece Agency <{smtp_user}>"

    agency_emails_raw = (overrides.get("mail.agency_email_recipients", "") or settings.AGENCY_EMAIL_RECIPIENTS).strip()
    agency_emails = [e.strip() for e in agency_emails_raw.split(",") if e.strip()] or ["onepieceagency95@gmail.com"]

    wa_token = (settings.WHATSAPP_ACCESS_TOKEN or overrides.get("wa.access_token", "")).strip()
    wa_phone_id = (settings.WHATSAPP_PHONE_NUMBER_ID or overrides.get("wa.phone_number_id", "")).strip()
    wa_recipients_raw = (overrides.get("wa.agency_recipients", "") or settings.WHATSAPP_AGENCY_RECIPIENTS).strip()
    wa_recipients = [p.strip() for p in wa_recipients_raw.split(",") if p.strip()]

    return {
        "dry_run": dry_run,
        "resend_api_key": resend_api_key,
        "brevo_api_key": brevo_api_key,
        "email_webhook_url": email_webhook_url,
        "email_webhook_secret": email_webhook_secret,
        "smtp_host": smtp_host,
        "smtp_port": smtp_port,
        "smtp_user": smtp_user,
        "smtp_password": smtp_password,
        "smtp_use_tls": smtp_use_tls,
        "email_from": email_from,
        "agency_email_recipients": agency_emails,
        "whatsapp_access_token": wa_token,
        "whatsapp_phone_number_id": wa_phone_id,
        "whatsapp_agency_recipients": wa_recipients,
    }
