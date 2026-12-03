import sys
from pathlib import Path


REQUIRED_IN_PROD = [
    "DATABASE_URL",
    "REDIS_URL",
    "SECRET_KEY",
    "ADMIN_EMAIL",
    "ADMIN_PASSWORD",
    "RAZORPAY_KEY_ID",
    "RAZORPAY_KEY_SECRET",
    "RAZORPAY_WEBHOOK_SECRET",
]


def main() -> int:
    env_path = Path(sys.argv[1] if len(sys.argv) > 1 else "backend/.env")
    if not env_path.exists():
        print(f"Missing env file: {env_path}")
        return 1

    values = {}
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        values[k.strip()] = v.strip()

    errors = []
    if len(values.get("SECRET_KEY", "")) < 32 or "replace-with" in values.get("SECRET_KEY", ""):
        errors.append("SECRET_KEY must be at least 32 random characters.")
    if values.get("APP_ENV") == "production":
        for key in REQUIRED_IN_PROD:
            if not values.get(key):
                errors.append(f"Missing required production variable: {key}")
        if values.get("DATABASE_URL", "").startswith("sqlite"):
            errors.append("Production DATABASE_URL must point to PostgreSQL, not SQLite.")
        if values.get("COOKIE_SECURE", "").lower() != "true":
            errors.append("COOKIE_SECURE must be true in production.")

    if errors:
        for err in errors:
            print(f"ERROR: {err}")
        return 1

    print(f"Environment check passed for {env_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
