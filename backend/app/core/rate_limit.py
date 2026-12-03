from collections import defaultdict
import time
from fastapi import HTTPException, Request, status
import redis
from .config import get_settings


_memory_buckets: dict[str, list[float]] = defaultdict(list)
_redis_client = None


def _get_redis():
    global _redis_client
    if _redis_client is not None:
        return _redis_client
    settings = get_settings()
    try:
        client = redis.Redis.from_url(settings.REDIS_URL, socket_connect_timeout=0.3, socket_timeout=0.3)
        client.ping()
        _redis_client = client
    except Exception:
        _redis_client = False
    return _redis_client


def rate_limit(scope: str, max_requests: int = 10, window_seconds: int = 60):
    def dependency(request: Request):
        settings = get_settings()
        if settings.APP_ENV == "test":
            return
        ip = request.client.host if request.client else "unknown"
        key = f"rl:{scope}:{ip}"
        now = time.time()

        client = _get_redis()
        if client:
            try:
                pipe = client.pipeline()
                pipe.incr(key)
                pipe.expire(key, window_seconds)
                count, _ = pipe.execute()
                if int(count) > max_requests:
                    raise HTTPException(
                        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                        detail="Too many requests. Please try again shortly.",
                    )
                return
            except HTTPException:
                raise
            except Exception:
                pass

        bucket = [ts for ts in _memory_buckets[key] if now - ts < window_seconds]
        if len(bucket) >= max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Please try again shortly.",
            )
        bucket.append(now)
        _memory_buckets[key] = bucket

    return dependency
