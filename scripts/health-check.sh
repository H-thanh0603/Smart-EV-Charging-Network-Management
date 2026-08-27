#!/bin/bash
# Health Check Script for V-GREEN
# Used by Docker health check and monitoring

set -euo pipefail

API_URL="${API_URL:-http://localhost:3000}"
OCPP_URL="${OCPP_URL:-http://localhost:8080}"

check_endpoint() {
  local url=$1
  local name=$2
  local timeout=${3:-5}

  if curl -sf --max-time "${timeout}" "${url}" > /dev/null 2>&1; then
    echo "✅ ${name}: OK"
    return 0
  else
    echo "❌ ${name}: FAILED"
    return 1
  fi
}

echo "=== V-GREEN Health Check ==="
echo "Time: $(date -Iseconds)"
echo ""

ERRORS=0

# Check API
check_endpoint "${API_URL}/api/health" "API Health" || ((ERRORS++))
check_endpoint "${API_URL}/api/health/ready" "API Readiness" || ((ERRORS++))

# Check OCPP
check_endpoint "${OCPP_URL}/ocpp/health" "OCPP Server" || ((ERRORS++))

# Check PostgreSQL
if command -v pg_isready &> /dev/null; then
  if pg_isready -h "${DB_HOST:-localhost}" -p "${DB_PORT:-5432}" -U "${DB_USER:-vgreen}" > /dev/null 2>&1; then
    echo "✅ PostgreSQL: OK"
  else
    echo "❌ PostgreSQL: FAILED"
    ((ERRORS++))
  fi
fi

# Check Redis
if command -v redis-cli &> /dev/null; then
  if redis-cli -h "${REDIS_HOST:-localhost}" -p "${REDIS_PORT:-6379}" ping > /dev/null 2>&1; then
    echo "✅ Redis: OK"
  else
    echo "❌ Redis: FAILED"
    ((ERRORS++))
  fi
fi

echo ""
echo "=== Result: ${ERRORS} errors ==="

if [ "${ERRORS}" -gt 0 ]; then
  exit 1
fi
