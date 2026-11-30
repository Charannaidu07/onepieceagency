from sqlalchemy.orm import Session
from ..config import get_settings
from ..models.notification import NotificationLog
from .email_service import send_email
from .whatsapp_service import send_whatsapp_message


def _record_log(
    db: Session,
    *,
    booking_id: int | None,
    user_id: int | None,
    event_type: str,
    channel: str,
    recipient_type: str,
    recipient: str,
    subject: str,
    message: str,
    status: str,
    provider_message_id: str,
    error_message: str,
) -> NotificationLog:
    entry = NotificationLog(
        booking_id=booking_id,
        user_id=user_id,
        event_type=event_type,
        channel=channel,
        recipient_type=recipient_type,
        recipient=recipient,
        subject=subject,
        message=message,
        status=status,
        provider_message_id=provider_message_id,
        error_message=error_message,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def dispatch_email(
    db: Session,
    *,
    booking_id: int | None,
    user_id: int | None,
    event_type: str,
    recipient_type: str,
    to_email: str,
    subject: str,
    message: str,
) -> NotificationLog:
    status, msg_id, err = send_email(to_email, subject, message)
    return _record_log(
        db,
        booking_id=booking_id,
        user_id=user_id,
        event_type=event_type,
        channel="email",
        recipient_type=recipient_type,
        recipient=to_email,
        subject=subject,
        message=message,
        status=status,
        provider_message_id=msg_id,
        error_message=err,
    )


def dispatch_whatsapp(
    db: Session,
    *,
    booking_id: int | None,
    user_id: int | None,
    event_type: str,
    recipient_type: str,
    to_phone: str,
    message: str,
) -> NotificationLog:
    status, msg_id, err = send_whatsapp_message(to_phone, message)
    return _record_log(
        db,
        booking_id=booking_id,
        user_id=user_id,
        event_type=event_type,
        channel="whatsapp",
        recipient_type=recipient_type,
        recipient=to_phone,
        subject="",
        message=message,
        status=status,
        provider_message_id=msg_id,
        error_message=err,
    )


def notify_customer_and_agency(
    db: Session,
    *,
    event_type: str,
    booking_id: int | None,
    user_id: int | None,
    customer_email: str | None = None,
    customer_phone: str | None = None,
    customer_subject: str = "",
    customer_message: str = "",
    notify_customer_email: bool = False,
    notify_customer_whatsapp: bool = False,
    agency_subject: str = "",
    agency_message: str = "",
    notify_agency_email: bool = False,
    notify_agency_whatsapp: bool = False,
) -> list[NotificationLog]:
    """Dispatch notifications according to the One Piece Agency event matrix and log every delivery."""
    settings = get_settings()
    logs: list[NotificationLog] = []

    if notify_customer_email and customer_email:
        logs.append(
            dispatch_email(
                db,
                booking_id=booking_id,
                user_id=user_id,
                event_type=event_type,
                recipient_type="customer",
                to_email=customer_email,
                subject=customer_subject,
                message=customer_message,
            )
        )

    if notify_customer_whatsapp and customer_phone:
        logs.append(
            dispatch_whatsapp(
                db,
                booking_id=booking_id,
                user_id=user_id,
                event_type=event_type,
                recipient_type="customer",
                to_phone=customer_phone,
                message=customer_message,
            )
        )

    if notify_agency_email and settings.AGENCY_ALERT_EMAIL:
        logs.append(
            dispatch_email(
                db,
                booking_id=booking_id,
                user_id=user_id,
                event_type=event_type,
                recipient_type="agency",
                to_email=settings.AGENCY_ALERT_EMAIL,
                subject=agency_subject or customer_subject,
                message=agency_message or customer_message,
            )
        )

    if notify_agency_whatsapp:
        for phone in settings.agency_phones_list:
            logs.append(
                dispatch_whatsapp(
                    db,
                    booking_id=booking_id,
                    user_id=user_id,
                    event_type=event_type,
                    recipient_type="agency",
                    to_phone=phone,
                    message=agency_message or customer_message,
                )
            )

    return logs
