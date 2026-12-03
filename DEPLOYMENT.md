# Deployment Guide (`DEPLOYMENT.md`)

Target: Paid Linux VPS (Ubuntu 24.04 LTS, 2 vCPU / 4 GB RAM / 40 GB SSD recommended initially) running Docker Engine, Docker Compose v2, Nginx, and Certbot (Let's Encrypt HTTPS).

## 1. Initial VPS Sizing & Upgrade Guidance
- **Starter VPS (2 vCPU / 4 GB RAM)**: Comfortably runs Nginx, React static build, FastAPI (2 Uvicorn workers), Celery worker + beat, PostgreSQL 16, and Redis 7 for early traffic.
- **Upgrade Triggers**: Scale to 4 vCPU / 8 GB RAM when PostgreSQL working-set + Redis exceeds 65% RAM, Celery queue latency > 5s, or PDF/upload volume grows.

## 2. Server Preparation
```bash
sudo apt-get update && sudo apt-get install -y docker.io docker-compose-plugin nginx certbot python3-certbot-nginx
```

## 3. Environment & Secrets Setup
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
# Configure APP_ENV=production, strong SECRET_KEY, PostgreSQL password, Redis URL,
# Razorpay keys, WhatsApp Cloud API, Resend/SMTP, and Google OAuth Client ID.
python3 infrastructure/scripts/validate_env.py backend/.env
```

## 4. Build, Migrate & Bootstrap Admin
```bash
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml exec backend alembic upgrade head
docker compose -f docker-compose.prod.yml exec backend python -m app.cli create-admin
```

## 5. Nginx Reverse Proxy & Let's Encrypt HTTPS
1. Copy `infrastructure/nginx/onepiece.conf` to `/etc/nginx/sites-available/onepiece.conf` and symlink to `/etc/nginx/sites-enabled/`.
2. Obtain SSL certificates:
   ```bash
   sudo certbot --nginx -d onepieceagency.in -d www.onepieceagency.in -d api.onepieceagency.in
   ```
3. Verify Nginx and reload: `sudo nginx -t && sudo systemctl reload nginx`.

## 6. Automated Encrypted Database Backups & Restore
- Backup script: `infrastructure/scripts/backup_db.sh` (runs `pg_dump` and encrypts with `openssl aes-256-cbc` / `gpg` into `infrastructure/backups/`).
- Cron example (`0 2 * * *`): `/path/to/repo/infrastructure/scripts/backup_db.sh`
- Restore script: `infrastructure/scripts/restore_db.sh <encrypted_backup_file>`.
