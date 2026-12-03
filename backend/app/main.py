from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from .api.v1.router import v1_router
from .core.config import get_settings
from .core.logging import logger
from .db.seed import seed_all
from .db.session import Base, SessionLocal, engine
import app.models  # noqa: F401


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = get_settings()
    if settings.APP_ENV != "production":
        Base.metadata.create_all(bind=engine)
        db = SessionLocal()
        try:
            seed_all(db)
        finally:
            db.close()
    logger.info(f"Started {settings.APP_NAME} in env={settings.APP_ENV}")
    yield


settings = get_settings()

app = FastAPI(
    title=settings.APP_NAME,
    version="2.0.0",
    description="Production Booking, Quotation, Razorpay Payment, WhatsApp & Email Platform for One Piece Agency.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
    return response


app.include_router(v1_router)


@app.get("/api/health")
@app.get("/api/v1/health")
def health_check():
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "env": settings.APP_ENV,
        "database_driver": engine.dialect.name,
    }
