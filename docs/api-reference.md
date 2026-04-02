# API Reference

Base URL: `http://localhost:8000/api/v1`

## Auth

- `POST /auth/login`
- `GET /auth/me`

### Example login request

```json
{
  "username": "admin",
  "password": "Hotel@123"
}
```

### Example login response

```json
{
  "access_token": "jwt-token",
  "token_type": "bearer",
  "expires_in_minutes": 720
}
```

## Users

- `GET /users`
- `POST /users`
- `GET /users/{user_id}`
- `PATCH /users/{user_id}`
- `DELETE /users/{user_id}`

## Staff

- `GET /staff`
- `POST /staff`
- `GET /staff/{staff_id}`
- `PATCH /staff/{staff_id}`
- `DELETE /staff/{staff_id}`

## Rooms

- `GET /rooms`
- `GET /rooms/availability`
- `POST /rooms`
- `GET /rooms/{room_id}`
- `PATCH /rooms/{room_id}`
- `DELETE /rooms/{room_id}`

### Example create room request

```json
{
  "room_number": "402",
  "room_type": "Suite",
  "floor": 4,
  "price_per_night": 420,
  "capacity": 2,
  "status": "Available",
  "description": "Corner suite with skyline view"
}
```

## Guests

- `GET /guests`
- `POST /guests`
- `GET /guests/{guest_id}`
- `GET /guests/{guest_id}/history`
- `PATCH /guests/{guest_id}`
- `DELETE /guests/{guest_id}`

### Example create guest request

```json
{
  "full_name": "Olivia Scott",
  "phone_number": "+44 7700 900123",
  "email": "olivia.scott@example.com",
  "address": "22 Bridge Lane, London",
  "id_type": "Passport",
  "id_number": "UK778899"
}
```

## Reservations

- `GET /reservations`
- `GET /reservations/calendar`
- `POST /reservations`
- `GET /reservations/{reservation_id}`
- `PATCH /reservations/{reservation_id}`
- `POST /reservations/{reservation_id}/check-in`
- `POST /reservations/{reservation_id}/check-out`
- `POST /reservations/{reservation_id}/cancel`
- `DELETE /reservations/{reservation_id}`

### Example create reservation request

```json
{
  "guest_id": 1,
  "room_id": 8,
  "check_in_date": "2026-03-30",
  "check_out_date": "2026-04-02",
  "guests_count": 2,
  "extra_charges": 45,
  "booking_status": "Confirmed",
  "special_requests": "Late arrival after 9 PM"
}
```

### Example reservation response excerpt

```json
{
  "id": 1,
  "booking_code": "RES-000001",
  "guest": {
    "id": 1,
    "full_name": "Emma Wilson"
  },
  "room": {
    "id": 8,
    "room_number": "204",
    "room_type": "Suite"
  },
  "booking_status": "Checked-in",
  "payment_status": "Partial",
  "total_amount": 1218.0
}
```

## Billing

- `GET /billing/invoices`
- `GET /billing/invoices/{invoice_id}`
- `POST /billing/payments`

### Example payment request

```json
{
  "reservation_id": 1,
  "amount": 250,
  "payment_method": "Card",
  "note": "Front desk settlement",
  "reference": "POS-8271"
}
```

## Reports

- `GET /reports/dashboard`
- `GET /reports/analytics`

## Settings

- `GET /settings`
- `PATCH /settings`

### Example settings update request

```json
{
  "hotel_name": "Harbor Light Hotel",
  "currency": "USD",
  "tax_rate": 0.1,
  "service_fee_rate": 0.05,
  "low_availability_threshold": 5,
  "check_in_time": "14:00",
  "check_out_time": "12:00"
}
```
