# V-GREEN Smart EV Charging Network Management

A comprehensive EV charging network management system built with Next.js 14, Prisma 7, PostgreSQL, Redis, and OCPP 1.6 J.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        V-GREEN System                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │  Mobile App  │  │  Web Admin   │  │  Station Operator    │  │
│  │  (Expo RN)   │  │  (Next.js)   │  │  Portal (Next.js)    │  │
│  └──────┬───────┘  └──────┬───────┘  └──────────┬───────────┘  │
│         │                 │                      │               │
│         └─────────────────┼──────────────────────┘               │
│                           │                                      │
│                    ┌──────▼──────┐                               │
│                    │   Next.js   │                               │
│                    │   API       │                               │
│                    │   Routes    │                               │
│                    └──────┬──────┘                               │
│                           │                                      │
│         ┌─────────────────┼─────────────────┐                    │
│         │                 │                 │                    │
│  ┌──────▼──────┐  ┌──────▼──────┐  ┌──────▼──────┐             │
│  │  PostgreSQL │  │    Redis    │  │  OCPP 1.6 J │             │
│  │  Database   │  │   Cache     │  │   Server    │             │
│  └─────────────┘  └─────────────┘  └─────────────┘             │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Features

### Backend
- **50+ API Routes** — Auth, Stations, Sessions, Payments, Wallet, Loyalty, Vouchers
- **OCPP 1.6 J Backend** — WebSocket server for charge point communication
- **Business Logic** — Revenue split, dynamic pricing, onboarding workflow, dispute management
- **Security** — Rate limiting, CSP headers, brute-force protection, JWT with refresh tokens

### Frontend
- **Admin Dashboard** — 8 pages (stations, users, revenue, SLA, disputes, onboarding)
- **Operator Portal** — 5 pages (dashboard, stations, sessions, revenue, maintenance)
- **Mobile App** — 6 screens (login, home, stations, sessions, wallet, profile)

### Infrastructure
- **CI/CD** — GitHub Actions pipeline (lint → test → build → deploy)
- **Monitoring** — Prometheus + Grafana dashboards
- **Backup** — Automated PostgreSQL + Redis backup to S3
- **Docker** — Multi-stage build with docker-compose

### Testing
- **Unit Tests** — 36+ tests with Vitest
- **E2E Tests** — Playwright for web, Detox for mobile
- **Load Tests** — k6 scripts (load, stress, soak)
- **Security Audit** — OWASP Top 10 checks

## Quick Start

### Prerequisites
- Node.js 20+
- PostgreSQL 16+
- Redis 7+

### Development

```bash
# Install dependencies
npm install

# Setup database
npx prisma migrate dev
npx prisma db seed

# Start development server
npm run dev
```

### Docker

```bash
# Start all services
docker compose up -d

# Run migrations
docker compose exec app npx prisma migrate deploy

# Seed database
docker compose exec app npx prisma db seed
```

## Testing

```bash
# Unit tests
npm test

# E2E tests (requires running server)
npx playwright test

# Mobile E2E tests (requires simulator)
cd mobile && npx detox test

# Load tests (requires k6)
k6 run loadtest/api-load.js

# Security audit
npx tsx scripts/security-audit.ts
```

## API Documentation

OpenAPI 3.1 specification available at `docs/api/openapi.yaml`.

Key endpoints:
- `POST /api/auth/login` — Login
- `GET /api/stations` — List stations
- `POST /api/sessions/start` — Start charging
- `GET /api/wallet` — Wallet balance
- `GET /api/health` — Health check

## Deployment

See `docs/deployment.md` for detailed deployment guide.

### Quick Deploy

```bash
# Deploy to production
npm run build
npm start
```

### Environment Variables

```env
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
JWT_SECRET=your-secret-min-16-chars
JWT_REFRESH_SECRET=your-refresh-secret-min-16-chars
NEXT_PUBLIC_API_URL=https://api.vgreen.vn
```

## Security

- Rate limiting on all API endpoints
- JWT with 15-minute access tokens + 7-day refresh tokens
- Brute-force protection (5 attempts → 15min lockout)
- CSP headers, HSTS, X-Frame-Options
- Input validation with Zod
- SQL injection protection via Prisma ORM

## License

Private — V-GREEN © 2024
