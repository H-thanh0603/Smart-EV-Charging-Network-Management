#!/bin/bash
# PostgreSQL Backup Script for V-GREEN
# Run daily via cron: 0 2 * * * /opt/vgreen/scripts/backup.sh
#
# Requirements:
# - PGPASSWORD environment variable set
# - awscli configured (for S3 backup)
# - S3_BUCKET environment variable set

set -euo pipefail

# Config
BACKUP_DIR="/opt/vgreen/backups"
S3_BUCKET="${S3_BUCKET:-vgreen-backups}"
RETENTION_DAYS=30
DATE=$(date +%Y%m%d_%H%M%S)
DB_NAME="ev_charging"
BACKUP_FILE="${BACKUP_DIR}/${DB_NAME}_${DATE}.sql.gz"

# Ensure backup directory exists
mkdir -p "${BACKUP_DIR}"

echo "[$(date)] Starting backup of ${DB_NAME}..."

# Dump database
pg_dump \
  -h "${DB_HOST:-localhost}" \
  -p "${DB_PORT:-5432}" \
  -U "${DB_USER:-vgreen}" \
  -d "${DB_NAME}" \
  --no-owner \
  --no-acl \
  --clean \
  --if-exists \
  | gzip > "${BACKUP_FILE}"

# Verify backup
FILESIZE=$(stat -f%z "${BACKUP_FILE}" 2>/dev/null || stat -c%s "${BACKUP_FILE}")
if [ "${FILESIZE}" -lt 1000 ]; then
  echo "[$(date)] ERROR: Backup file too small (${FILESIZE} bytes). Possible failure."
  rm -f "${BACKUP_FILE}"
  exit 1
fi

echo "[$(date)] Backup created: ${BACKUP_FILE} (${FILESIZE} bytes)"

# Upload to S3 (if configured)
if [ -n "${S3_BUCKET}" ] && command -v aws &> /dev/null; then
  echo "[$(date)] Uploading to s3://${S3_BUCKET}/backups/"
  aws s3 cp "${BACKUP_FILE}" "s3://${S3_BUCKET}/backups/$(basename ${BACKUP_FILE})" \
    --storage-class STANDARD_IA \
    --only-show-errors
  echo "[$(date)] S3 upload complete"
fi

# Cleanup old backups
echo "[$(date)] Cleaning up backups older than ${RETENTION_DAYS} days..."
find "${BACKUP_DIR}" -name "*.sql.gz" -mtime +${RETENTION_DAYS} -delete

# Also backup Redis RDB
if command -v redis-cli &> /dev/null; then
  echo "[$(date)] Saving Redis RDB..."
  redis-cli BGSAVE
  sleep 2
  REDIS_DUMP="/data/dump.rdb"
  if [ -f "${REDIS_DUMP}" ]; then
    cp "${REDIS_DUMP}" "${BACKUP_DIR}/redis_${DATE}.rdb"
    echo "[$(date)] Redis backup saved"
  fi
fi

echo "[$(date)] Backup completed successfully!"
