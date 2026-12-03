import json
import logging
import re
from datetime import datetime, timezone


SENSITIVE_KEYS = ("password", "secret", "token", "authorization", "signature", "api_key")
REDACT_PATTERN = re.compile(
    r'("?(?:password|secret|token|authorization|signature|api_key)"?\s*[:=]\s*"?)([^",\s}]+)',
    re.IGNORECASE,
)


def redact_text(value: str) -> str:
    return REDACT_PATTERN.sub(r"\1[REDACTED]", value)


class StructuredJsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "ts": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": redact_text(record.getMessage()),
        }
        if record.exc_info:
            payload["exception"] = redact_text(self.formatException(record.exc_info))
        return json.dumps(payload)


def configure_logging() -> logging.Logger:
    logger = logging.getLogger("onepiece")
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(StructuredJsonFormatter())
        logger.addHandler(handler)
    logger.setLevel(logging.INFO)
    logger.propagate = False
    return logger


logger = configure_logging()
