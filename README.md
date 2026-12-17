# MWT Connect – Internship & Client Management System

Internal enterprise admin platform for **Media Wave Technologies**, built with React, TypeScript, Tailwind CSS, Node.js, Express.js, and MongoDB. All date-sensitive analytics, lifecycle transitions, and reminder schedules operate in `Asia/Kolkata` (IST).

---

## Project Structure

- `backend/` — Express REST API, Mongoose models, JWT auth, IST scheduler (`node-cron`), CSV/Excel exports, Vitest integration suite.
- `frontend/` — React + Vite + TypeScript + Tailwind CSS admin UI, React Hook Form + Zod, Recharts analytics, Lucide icons.
- `docs/ARCHITECTURE.md` — Complete system architecture, schema design, and API specification.
- `docker-compose.yml` — Multi-container production stack (MongoDB, Backend API, Nginx Frontend).

---

## Local Development Setup

### Prerequisites
- Node.js `>= 20`
- MongoDB (local instance or MongoDB Atlas URI)

### 1. Backend Configuration & Run
```bash
cd backend
cp .env.example .env
# Update MONGODB_URI, JWT_SECRET, and SEED_ADMIN_* credentials in .env
npm install
npm run seed   # Seeds initial admin + default internship domains idempotently
npm run dev    # Starts API on http://localhost:5000
```

### 2. Frontend Configuration & Run
```bash
cd frontend
cp .env.example .env
npm install
npm run dev    # Starts Vite dev server on http://localhost:5173
```

---

## Verification & Testing

### Backend Integration Tests
Uses `vitest`, `supertest`, and `mongodb-memory-server` (no external DB required to run tests):
```bash
cd backend
npm test
```

### Frontend Typecheck & Production Build
```bash
cd frontend
npm run typecheck
npm run build
```

---

## Production Deployment

### Option A: Docker Compose (Recommended)
Set a strong `JWT_SECRET` and admin seed credentials in your environment, then launch:
```bash
docker compose up -d --build
```
- Frontend (Nginx): `http://localhost:8080` (proxies `/api/*` to backend)
- Backend API: `http://localhost:5000`
- Health Probe: `GET /api/health`

### Option B: Standalone Node + Static Hosting
1. Build frontend: `cd frontend && npm ci && npm run build`
2. Set `NODE_ENV=production` and a strong `JWT_SECRET` in `backend/.env`.
3. Either serve `frontend/dist` behind Nginx/CDN pointing `/api` to the Express backend, or set `SERVE_FRONTEND=true` in `backend/.env` to serve the SPA directly from Express.
4. Start backend with a process manager (e.g. `pm2 start src/server.js --name mwt-connect-api`).
