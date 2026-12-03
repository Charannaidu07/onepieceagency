#!/usr/bin/env bash
set -euo pipefail

ENC_FILE="${1:?Usage: restore_db.sh <encrypted_backup_file>}"
PASSPHRASE="${BACKUP_ENCRYPTION_KEY:?Set BACKUP_ENCRYPTION_KEY before restoring}"

openssl enc -d -aes-256-cbc -pbkdf2 -pass "pass:${PASSPHRASE}" -in "${ENC_FILE}" \
  | gunzip \
  | docker compose -f docker-compose.prod.yml exec -T postgres psql -U "${POSTGRES_USER:-onepiece}" "${POSTGRES_DB:-onepiece_agency}"

echo "Database restore complete from ${ENC_FILE}"
