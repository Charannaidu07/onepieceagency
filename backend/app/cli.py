import argparse
from app.core.config import get_settings
from app.core.security import hash_password
from app.db.seed import seed_all
from app.db.session import Base, SessionLocal, engine
from app.models.user import User


def cmd_create_admin() -> None:
    settings = get_settings()
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        email = settings.ADMIN_EMAIL.lower().strip()
        existing = db.query(User).filter(User.email == email).first()
        if existing:
            existing.role = "admin"
            existing.is_verified = True
            existing.is_active = True
            existing.password_hash = hash_password(settings.ADMIN_PASSWORD)
            db.commit()
            print(f"Updated administrator account: {email}")
        else:
            db.add(
                User(
                    name=settings.ADMIN_NAME,
                    phone=settings.ADMIN_PHONE,
                    email=email,
                    password_hash=hash_password(settings.ADMIN_PASSWORD),
                    role="admin",
                    is_verified=True,
                    is_active=True,
                )
            )
            db.commit()
            print(f"Created administrator account: {email}")
    finally:
        db.close()


def cmd_seed() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_all(db)
        print("Database seeded successfully.")
    finally:
        db.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="One Piece Agency management CLI")
    parser.add_argument("command", choices=["create-admin", "seed"])
    args = parser.parse_args()
    if args.command == "create-admin":
        cmd_create_admin()
    elif args.command == "seed":
        cmd_seed()


if __name__ == "__main__":
    main()
