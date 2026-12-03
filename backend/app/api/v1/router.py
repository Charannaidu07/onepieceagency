from fastapi import APIRouter
from . import admin, auth, bookings, catalog, payments, users, webhooks

v1_router = APIRouter(prefix="/api/v1")
v1_router.include_router(auth.router)
v1_router.include_router(catalog.router)
v1_router.include_router(users.router)
v1_router.include_router(bookings.router)
v1_router.include_router(payments.router)
v1_router.include_router(webhooks.router)
v1_router.include_router(admin.router)
