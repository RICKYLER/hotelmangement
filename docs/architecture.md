# Hotel Management System Architecture

## 1. Architecture Overview

The application is organized as a two-app monorepo:

- `frontend/`: Next.js App Router dashboard for hotel administrators, receptionists, and staff
- `backend/`: FastAPI REST API with domain services and PostgreSQL persistence

### Frontend responsibilities

- Session-driven login/logout
- Protected dashboard routes via middleware
- Reusable SaaS-style layout with sidebar and topbar
- CRUD screens for rooms, guests, reservations, staff, and settings
- Analytics charts and invoice presentation
- API proxy routes so browser requests stay same-origin

### Backend responsibilities

- JWT authentication and role checks
- CRUD endpoints for hotel operations entities
- Reservation availability logic and stay lifecycle transitions
- Invoice generation and payment reconciliation
- Dashboard KPIs and analytics reporting
- Seed data for a realistic startup dataset

## 2. Recommended Folder Structure

```text
backend/app/
├─ api/
│  ├─ deps.py
│  ├─ router.py
│  └─ routes/
│     ├─ auth.py
│     ├─ users.py
│     ├─ staff.py
│     ├─ rooms.py
│     ├─ guests.py
│     ├─ reservations.py
│     ├─ billing.py
│     ├─ reports.py
│     └─ settings.py
├─ core/
│  ├─ config.py
│  ├─ database.py
│  └─ security.py
├─ models/
├─ schemas/
├─ services/
├─ main.py
└─ seed.py
```

```text
frontend/src/
├─ app/
│  ├─ (auth)/login
│  ├─ (dashboard)/
│  │  ├─ dashboard
│  │  ├─ rooms
│  │  ├─ guests
│  │  ├─ reservations
│  │  ├─ billing
│  │  ├─ staff
│  │  ├─ reports
│  │  └─ settings
│  └─ api/
│     ├─ auth/
│     └─ proxy/[...path]
├─ components/
│  ├─ dashboard/
│  ├─ forms/
│  ├─ layout/
│  ├─ providers/
│  ├─ shared/
│  └─ ui/
└─ lib/
```

## 3. Database Schema Design

### Tables

#### `users`

- `id`
- `username`
- `email`
- `full_name`
- `hashed_password`
- `role`
- `is_active`
- `created_at`
- `updated_at`

#### `staff`

- `id`
- `user_id`
- `full_name`
- `position`
- `shift`
- `contact_number`
- `email`
- `role`
- `status`
- `created_at`
- `updated_at`

#### `rooms`

- `id`
- `room_number`
- `room_type`
- `floor`
- `price_per_night`
- `capacity`
- `status`
- `description`
- `created_at`
- `updated_at`

#### `guests`

- `id`
- `full_name`
- `phone_number`
- `email`
- `address`
- `id_type`
- `id_number`
- `created_at`
- `updated_at`

#### `reservations`

- `id`
- `booking_code`
- `guest_id`
- `room_id`
- `created_by`
- `check_in_date`
- `check_out_date`
- `guests_count`
- `room_rate`
- `nights`
- `extra_charges`
- `tax_rate`
- `service_fee_rate`
- `total_amount`
- `payment_status`
- `booking_status`
- `special_requests`
- `checked_in_at`
- `checked_out_at`
- `created_at`
- `updated_at`

#### `payments`

- `id`
- `reservation_id`
- `invoice_id`
- `amount`
- `payment_method`
- `status`
- `note`
- `reference`
- `paid_at`
- `created_at`
- `updated_at`

#### `invoices`

- `id`
- `invoice_number`
- `reservation_id`
- `subtotal`
- `tax_amount`
- `service_fee_amount`
- `extra_charges_amount`
- `total_amount`
- `amount_paid`
- `balance_due`
- `issued_at`
- `created_at`
- `updated_at`

#### `hotel_settings`

- `id`
- `hotel_name`
- `address`
- `phone_number`
- `email`
- `currency`
- `tax_rate`
- `service_fee_rate`
- `low_availability_threshold`
- `check_in_time`
- `check_out_time`
- `created_at`
- `updated_at`

## 4. Backend API Design

Base prefix: `/api/v1`

- `auth`
- `users`
- `staff`
- `rooms`
- `guests`
- `reservations`
- `billing`
- `reports`
- `settings`

The backend is organized with:

- `models/` for SQLAlchemy entities
- `schemas/` for Pydantic request/response contracts
- `services/` for hotel business logic
- `api/routes/` for thin REST controllers

## 5. Frontend Page Structure

- `/login`
- `/dashboard`
- `/rooms`
- `/rooms/new`
- `/rooms/[id]/edit`
- `/guests`
- `/guests/new`
- `/guests/[id]/edit`
- `/reservations`
- `/reservations/new`
- `/billing`
- `/billing/[invoiceId]`
- `/staff`
- `/reports`
- `/settings`

## 6. Sample Dashboard UI Layout

### Main shell

- Left sidebar navigation
- Top header with section title, date, alerts, and user session controls
- Responsive content area with cards, charts, and tables

### Dashboard composition

- Summary KPI cards
- Revenue trend chart
- Room status distribution chart
- Recent bookings table
- Front desk notifications panel

## 7. Phase Breakdown

- Phase 1: project setup and architecture
- Phase 2: database schema and backend models
- Phase 3: authentication and user roles
- Phase 4: rooms and guests CRUD
- Phase 5: reservations and check-in/check-out workflow
- Phase 6: billing and payments
- Phase 7: analytics dashboard
- Phase 8: UI polish and local deployment guide
