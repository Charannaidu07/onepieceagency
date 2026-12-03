from celery import Celery
from ..core.config import get_settings

settings = get_settings()

celery_app = Celery(
    "onepiece_worker",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
)

celery_app.conf.update(
    task_always_eager=settings.CELERY_TASK_ALWAYS_EAGER,
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="UTC",
    enable_utc=True,
    beat_schedule={
        "reconcile-reminders": {
            "task": "app.tasks.notifications.check_pending_reminders",
            "schedule": 3600.0,
        }
    },
)
