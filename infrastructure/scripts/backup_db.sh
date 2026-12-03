#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="$(cd "$(dirname "$0")/../backups" && pwd)"
STAMP="$(date -u +%Y%m%d_%H%M%S)"
OUT_FILE="${BACKUP_DIR}/onepiece_${STAMP}.sql.gz.enc"
PASSPHRASE="${BACKUP_ENCRYPTION_KEY:?Set BACKUP_ENCRYPTION_KEY before running backup}"

docker compose -f docker-compose.prod.yml exec -T postgres pg_dump -U "${POSTGRES_USER:-onepiece}" "${POSTGRES_DB:-onepiece_agency}" \
  | gzip -9 \
  | openssl enc -aes-256-cbc -salt -pbkdf2 -pass "pass:${PASSPHRASE}" -out "${OUT_FILE}"

echo "Encrypted backup created: ${OUT_FILE}"
