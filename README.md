# Hotel Management System

Production-style full-stack hotel operations platform built with `Next.js`, `React`, `TypeScript`, `Tailwind CSS`, `FastAPI`, `SQLAlchemy`, and `PostgreSQL`.

## Stack

- Frontend: Next.js App Router, React 19, TypeScript, Tailwind CSS, Recharts
- Backend: FastAPI, SQLAlchemy 2, Pydantic, JWT authentication
- Database: PostgreSQL
- Local infra: Docker Compose for PostgreSQL

## Project Structure

```text
Hotel management/
├─ backend/
│  ├─ app/
│  │  ├─ api/
│  │  ├─ core/
│  │  ├─ models/
│  │  ├─ schemas/
│  │  ├─ services/
│  │  ├─ main.py
│  │  └─ seed.py
│  ├─ .env.example
│  └─ requirements.txt
├─ docs/
│  ├─ api-reference.md
│  └─ architecture.md
├─ frontend/
│  ├─ src/
│  │  ├─ app/
│  │  ├─ components/
│  │  └─ lib/
│  ├─ .env.example
│  └─ package.json
├─ docker-compose.yml
└─ README.md
```

## Setup

### 1. Start PostgreSQL

```bash
docker compose up -d postgres
```

### 2. Run the backend

```bash
cd backend
copy .env.example .env
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 3. Run the frontend

```bash
cd frontend
copy .env.example .env.local
npm install
npm run dev
```

### 4. Open the app

- Frontend: [http://localhost:3000](http://localhost:3000)
- Backend docs: [http://localhost:8000/docs](http://localhost:8000/docs)

## Seeded Accounts

- `admin` / `Hotel@123`
- `reception` / `Hotel@123`
- `staff` / `Hotel@123`

## Delivered Modules

- Authentication and role-based access
- Dashboard metrics, charts, recent bookings, notifications
- Room CRUD and inventory filters
- Guest CRUD and booking history
- Reservation workflow with check-in, check-out, cancellation, and calendar
- Billing, invoice detail page, and payment capture
- Staff management
- Reports and analytics
- Hotel settings

## Verification

- Frontend lint: `npm run lint`
- Frontend production build: `npm run build`
- Backend import smoke test: `python -c "from app.main import app; print(app.title)"`

## Documentation

- Architecture: [docs/architecture.md](/Users/User/Desktop/whole%20project/Hotel%20management/docs/architecture.md)
- API reference: [docs/api-reference.md](/Users/User/Desktop/whole%20project/Hotel%20management/docs/api-reference.md)
