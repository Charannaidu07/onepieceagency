import hashlib
from pathlib import Path
import secrets
import boto3
from fastapi import HTTPException, UploadFile, status
from ...core.config import get_settings


ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".pdf", ".txt", ".csv"}
ALLOWED_MIME_PREFIXES = ("image/jpeg", "image/png", "image/webp", "application/pdf", "text/plain", "text/csv")
MAX_FILE_BYTES = 10 * 1024 * 1024


def _validate_magic_bytes(ext: str, raw: bytes) -> None:
    if ext in (".jpg", ".jpeg") and not raw.startswith(b"\xff\xd8\xff"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid JPEG image content.")
    if ext == ".png" and not raw.startswith(b"\x89PNG\r\n\x1a\n"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid PNG image content.")
    if ext == ".webp" and not (raw[:4] == b"RIFF" and raw[8:12] == b"WEBP"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid WEBP image content.")
    if ext == ".pdf" and not raw.startswith(b"%PDF"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid PDF file content.")


async def save_private_upload(file: UploadFile) -> dict:
    original_name = Path(file.filename or "upload.bin").name
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Unsupported file type: {ext}")
    if file.content_type and file.content_type not in ALLOWED_MIME_PREFIXES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Unsupported MIME type: {file.content_type}")

    raw = await file.read()
    if not raw or len(raw) > MAX_FILE_BYTES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File must be between 1 byte and 10 MB.")

    _validate_magic_bytes(ext, raw)
    digest = hashlib.sha256(raw).hexdigest()
    storage_key = f"{secrets.token_hex(16)}{ext}"
    settings = get_settings()

    if settings.STORAGE_PROVIDER == "s3" and settings.S3_BUCKET:
        s3 = boto3.client(
            "s3",
            endpoint_url=settings.S3_ENDPOINT_URL or None,
            aws_access_key_id=settings.S3_ACCESS_KEY_ID,
            aws_secret_access_key=settings.S3_SECRET_ACCESS_KEY,
            region_name=settings.S3_REGION,
        )
        s3.put_object(Bucket=settings.S3_BUCKET, Key=storage_key, Body=raw, ContentType=file.content_type or "application/octet-stream")
        provider = "s3"
    else:
        upload_dir = Path(settings.UPLOAD_DIR)
        upload_dir.mkdir(parents=True, exist_ok=True)
        (upload_dir / storage_key).write_bytes(raw)
        provider = "local"

    return {
        "original_filename": original_name,
        "storage_key": storage_key,
        "storage_provider": provider,
        "content_type": file.content_type or "application/octet-stream",
        "size_bytes": len(raw),
        "sha256": digest,
    }


def read_private_upload(storage_key: str, storage_provider: str) -> bytes:
    settings = get_settings()
    safe_key = Path(storage_key).name
    if storage_provider == "s3" and settings.S3_BUCKET:
        s3 = boto3.client(
            "s3",
            endpoint_url=settings.S3_ENDPOINT_URL or None,
            aws_access_key_id=settings.S3_ACCESS_KEY_ID,
            aws_secret_access_key=settings.S3_SECRET_ACCESS_KEY,
            region_name=settings.S3_REGION,
        )
        obj = s3.get_object(Bucket=settings.S3_BUCKET, Key=safe_key)
        return obj["Body"].read()

    path = Path(settings.UPLOAD_DIR) / safe_key
    if not path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Stored file not found.")
    return path.read_bytes()
