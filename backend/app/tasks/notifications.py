import hashlib
from sqlalchemy.orm import Session
from ..core.config import get_settings
from ..core.logging import logger
from ..db.session import SessionLocal
from ..integrations.email.mailer import send_email_message
from ..integrations.whatsapp.cloud_api import WhatsAppCloudService
from ..models.system import Notification, NotificationAttempt
from ..services.messaging_config import get_runtime_messaging_config
from .celery_app import celery_app


def _make_dedup_key(event_type: str, channel: str, recipient: str, booking_id: int | None, scope: str = "") -> str:
    raw = f"{event_type}:{channel}:{recipient}:{booking_id or 0}:{scope}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:64]


def enqueue_notification(
    db: Session,
    *,
    event_type: str,
    channel: str,
    recipient_type: str,
    recipient: str,
    subject: str,
    message: str,
    booking_id: int | None = None,
    user_id: int | None = None,
    template_name: str = "",
    dedup_scope: str = "",
) -> Notification:
    dedup_key = _make_dedup_key(event_type, channel, recipient, booking_id, dedup_scope)
    existing = db.query(Notification).filter(Notification.dedup_key == dedup_key).first()
    if existing:
        return existing

    notif = Notification(
        booking_id=booking_id,
        user_id=user_id,
        dedup_key=dedup_key,
        event_type=event_type,
        channel=channel,
        recipient_type=recipient_type,
        recipient=recipient,
        subject=subject,
        message=message,
        status="PENDING",
    )
    db.add(notif)
    db.commit()
    db.refresh(notif)

    settings = get_settings()
    if settings.CELERY_TASK_ALWAYS_EAGER:
        deliver_notification_task(notif.id, template_name)
        db.refresh(notif)
    else:
        deliver_notification_task.delay(notif.id, template_name)
    return notif


def dispatch_event_notifications(
    db: Session,
    *,
    event_type: str,
    booking_id: int | None,
    user_id: int | None,
    customer_email: str | None = None,
    customer_phone: str | None = None,
    customer_whatsapp_opt_in: bool = True,
    customer_subject: str = "",
    customer_message: str = "",
    agency_subject: str = "",
    agency_message: str = "",
    notify_customer_email: bool = True,
    notify_customer_whatsapp: bool = True,
    notify_agency: bool = True,
    dedup_scope: str = "",
) -> list[Notification]:
    cfg = get_runtime_messaging_config(db)
    created: list[Notification] = []

    if notify_customer_email and customer_email:
        created.append(
            enqueue_notification(
                db,
                event_type=event_type,
                channel="email",
                recipient_type="customer",
                recipient=customer_email,
                subject=customer_subject,
                message=customer_message,
                booking_id=booking_id,
                user_id=user_id,
                dedup_scope=dedup_scope,
            )
        )

    if notify_customer_whatsapp and customer_phone and customer_whatsapp_opt_in:
        created.append(
            enqueue_notification(
                db,
                event_type=event_type,
                channel="whatsapp",
                recipient_type="customer",
                recipient=customer_phone,
                subject="",
                message=customer_message,
                booking_id=booking_id,
                user_id=user_id,
                dedup_scope=dedup_scope,
            )
        )

    if notify_agency:
        for email in cfg["agency_email_recipients"]:
            created.append(
                enqueue_notification(
                    db,
                    event_type=event_type,
                    channel="email",
                    recipient_type="agency",
                    recipient=email,
                    subject=agency_subject or customer_subject,
                    message=agency_message or customer_message,
                    booking_id=booking_id,
                    user_id=user_id,
                    dedup_scope=dedup_scope,
                )
            )
        for phone in cfg["whatsapp_agency_recipients"]:
            created.append(
                enqueue_notification(
                    db,
                    event_type=event_type,
                    channel="whatsapp",
                    recipient_type="agency",
                    recipient=phone,
                    subject="",
                    message=agency_message or customer_message,
                    booking_id=booking_id,
                    user_id=user_id,
                    dedup_scope=dedup_scope,
                )
            )

    return created


@celery_app.task(bind=True, max_retries=3, default_retry_delay=30)
def deliver_notification_task(self, notification_id: int, template_name: str = "") -> str:
    db = SessionLocal()
    try:
        notif = db.query(Notification).filter(Notification.id == notification_id).first()
        if not notif:
            return "missing"

        cfg = get_runtime_messaging_config(db)
        attempt_num = db.query(NotificationAttempt).filter(NotificationAttempt.notification_id == notif.id).count() + 1
        if notif.channel == "email":
            status_val, msg_id, detail = send_email_message(
                to_email=notif.recipient,
                subject=notif.subject,
                text_body=notif.message,
                config=cfg,
            )
        else:
            status_val, msg_id, detail = WhatsAppCloudService.send_message(
                to_phone=notif.recipient,
                body_text=notif.message,
                template_name=template_name,
                config=cfg,
            )

        notif.status = status_val
        notif.provider_message_id = msg_id
        notif.error_message = "" if status_val in ("SENT", "DRY_RUN") else detail
        db.add(
            NotificationAttempt(
                notification_id=notif.id,
                attempt_number=attempt_num,
                status=status_val,
                provider_response=detail[:1000],
            )
        )
        db.commit()
        return status_val
    except Exception as exc:
        logger.error(f"Notification delivery error id={notification_id}: {exc}")
        settings = get_settings()
        if settings.CELERY_TASK_ALWAYS_EAGER:
            notif = db.query(Notification).filter(Notification.id == notification_id).first()
            if notif:
                notif.status = "FAILED"
                notif.error_message = str(exc)[:500]
                db.commit()
            return "FAILED"
        raise self.retry(exc=exc, countdown=min(300, 30 * (2 ** self.request.retries)))
    finally:
        db.close()


@celery_app.task
def check_pending_reminders() -> dict:
    return {"checked": True}
