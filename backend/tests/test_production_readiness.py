from __future__ import annotations

from fastapi.testclient import TestClient

from conftest import auth_headers


def _list_reservations(client: TestClient, headers: dict[str, str]):
    response = client.get("/api/v1/reservations?page=1&page_size=50", headers=headers)
    assert response.status_code == 200, response.text
    return response.json()["items"]


def _reservation_for_guest(client: TestClient, headers: dict[str, str], guest_name: str):
    reservations = _list_reservations(client, headers)
    return next(item for item in reservations if item["guest"]["full_name"] == guest_name)


def _first_guest(client: TestClient, headers: dict[str, str]):
    response = client.get("/api/v1/guests?page=1&page_size=20", headers=headers)
    assert response.status_code == 200, response.text
    return response.json()["items"][0]


def _first_invoice(client: TestClient, headers: dict[str, str]):
    response = client.get("/api/v1/billing/invoices", headers=headers)
    assert response.status_code == 200, response.text
    return response.json()[0]


def test_ws_token_requires_auth_and_issues_short_lived_token(client: TestClient):
    unauthorized = client.post("/api/v1/auth/ws-token")
    assert unauthorized.status_code == 401

    authorized = client.post("/api/v1/auth/ws-token", headers=auth_headers(client))
    assert authorized.status_code == 200, authorized.text
    payload = authorized.json()
    assert payload["socket_token"]
    assert payload["expires_in_minutes"] == 5


def test_split_settlement_reduces_invoice_balance(client: TestClient):
    headers = auth_headers(client)
    reservation = _reservation_for_guest(client, headers, "Daniel Lee")

    before = client.get(f"/api/v1/billing/reservations/{reservation['id']}/ledger", headers=headers)
    assert before.status_code == 200, before.text
    before_balance = before.json()["invoice"]["balance_due"]

    settlement = client.post(
        "/api/v1/billing/settlements",
        headers=headers,
        json={
            "reservation_id": reservation["id"],
            "context": "Partial settlement",
            "payments": [
                {
                    "amount": 75,
                    "payment_method": "Cash",
                    "note": "Desk settlement",
                    "reference": "SETTLE-001",
                },
                {
                    "amount": 25,
                    "payment_method": "Card",
                    "note": "Card top-up",
                    "reference": "SETTLE-002",
                },
            ],
        },
    )
    assert settlement.status_code == 201, settlement.text

    after = client.get(f"/api/v1/billing/reservations/{reservation['id']}/ledger", headers=headers)
    assert after.status_code == 200, after.text
    after_payload = after.json()
    assert after_payload["invoice"]["balance_due"] < before_balance
    assert len(after_payload["payments"]) >= 2


def test_refund_approval_creates_negative_payment_and_credit(client: TestClient):
    headers = auth_headers(client)
    reservation = _reservation_for_guest(client, headers, "Emma Wilson")
    ledger = client.get(f"/api/v1/billing/reservations/{reservation['id']}/ledger", headers=headers)
    assert ledger.status_code == 200, ledger.text
    positive_payment = next(payment for payment in ledger.json()["payments"] if payment["amount"] > 0)

    refund_request = client.post(
        "/api/v1/billing/refund-requests",
        headers=headers,
        json={
            "reservation_id": reservation["id"],
            "payment_id": positive_payment["id"],
            "amount": 25,
            "reason": "Guest service recovery refund",
            "payment_method": positive_payment["payment_method"],
            "note": "Approved by manager",
            "reference": "RFND-001",
        },
    )
    assert refund_request.status_code == 201, refund_request.text
    approval = refund_request.json()

    reviewed = client.patch(
        f"/api/v1/approvals/{approval['id']}",
        headers=headers,
        json={"status": "Approved", "review_note": "Approved in test"},
    )
    assert reviewed.status_code == 200, reviewed.text

    updated_ledger = client.get(f"/api/v1/billing/reservations/{reservation['id']}/ledger", headers=headers)
    assert updated_ledger.status_code == 200, updated_ledger.text
    updated_payload = updated_ledger.json()
    assert any(payment["amount"] < 0 for payment in updated_payload["payments"])
    assert any(item["label"] == "Approved refund credit" for item in updated_payload["line_items"])


def test_reservation_board_move_conflict_returns_409_with_suggestions(client: TestClient):
    headers = auth_headers(client)
    emma = _reservation_for_guest(client, headers, "Emma Wilson")
    daniel = _reservation_for_guest(client, headers, "Daniel Lee")

    response = client.post(
        "/api/v1/reservations/board/move",
        headers=headers,
        json={
            "reservation_id": daniel["id"],
            "new_room_id": emma["room_id"],
            "new_check_in_date": daniel["check_in_date"],
        },
    )
    assert response.status_code == 409, response.text
    conflict = response.json()["detail"]
    assert conflict["conflicts"]
    assert isinstance(conflict["suggested_rooms"], list)


def test_night_audit_records_review_and_blocks_duplicate_same_day(client: TestClient):
    headers = auth_headers(client)
    shift = client.post("/api/v1/shifts/open", headers=headers, json={"opening_note": "Start of shift"})
    assert shift.status_code == 201, shift.text

    first_run = client.post(
        "/api/v1/night-audit/run",
        headers=headers,
        json={"shift_session_id": shift.json()["id"]},
    )
    assert first_run.status_code == 201, first_run.text
    audit = first_run.json()
    assert audit["status"] in {"Needs Review", "Completed"}

    approvals = client.get("/api/v1/approvals", headers=headers)
    assert approvals.status_code == 200, approvals.text
    assert any(item["request_type"] == "Night Audit" for item in approvals.json())

    second_run = client.post(
        "/api/v1/night-audit/run",
        headers=headers,
        json={"shift_session_id": shift.json()["id"]},
    )
    assert second_run.status_code == 400


def test_file_upload_round_trip_for_guest_documents(client: TestClient):
    headers = auth_headers(client)
    guest = _first_guest(client, headers)

    upload = client.post(
        "/api/v1/files/upload",
        headers=headers,
        data={
            "owner_type": "Guest",
            "owner_id": str(guest["id"]),
            "category": "guest_id_document",
        },
        files={"upload": ("guest-id.txt", b"guest-id-content", "text/plain")},
    )
    assert upload.status_code == 201, upload.text
    asset = upload.json()

    listing = client.get(
        f"/api/v1/files?owner_type=Guest&owner_id={guest['id']}&category=guest_id_document",
        headers=headers,
    )
    assert listing.status_code == 200, listing.text
    assert any(item["id"] == asset["id"] for item in listing.json())

    fetched = client.get(f"/api/v1/files/{asset['id']}", headers=headers)
    assert fetched.status_code == 200
    assert fetched.content == b"guest-id-content"


def test_communication_send_without_smtp_fails_gracefully(client: TestClient):
    headers = auth_headers(client)
    invoice = _first_invoice(client, headers)

    preview = client.post(
        "/api/v1/communications/preview",
        headers=headers,
        json={
            "template_key": "invoice_delivery",
            "resource_type": "Invoice",
            "resource_id": invoice["id"],
            "to_address": "guest@example.com",
        },
    )
    assert preview.status_code == 200, preview.text

    send = client.post(
        "/api/v1/communications/send",
        headers=headers,
        json={
            "template_key": "invoice_delivery",
            "resource_type": "Invoice",
            "resource_id": invoice["id"],
            "to_address": "guest@example.com",
        },
    )
    assert send.status_code == 201, send.text
    assert send.json()["status"] == "Failed"
