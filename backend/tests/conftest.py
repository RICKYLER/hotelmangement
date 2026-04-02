from __future__ import annotations

import os
import shutil
from pathlib import Path

import pytest
from fastapi.testclient import TestClient


TESTS_DIR = Path(__file__).resolve().parent
TEST_DB_PATH = TESTS_DIR / "test.sqlite3"
TEST_UPLOADS_DIR = TESTS_DIR / "uploads"

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
os.environ["LOCAL_STORAGE_DIR"] = str(TEST_UPLOADS_DIR)
os.environ["CORS_ORIGINS"] = '["http://127.0.0.1:3000"]'

from app.core.database import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture()
def client() -> TestClient:
    if TEST_UPLOADS_DIR.exists():
        shutil.rmtree(TEST_UPLOADS_DIR)

    engine.dispose()
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    with TestClient(app) as test_client:
        yield test_client

    Base.metadata.drop_all(bind=engine)
    engine.dispose()
    if TEST_UPLOADS_DIR.exists():
        shutil.rmtree(TEST_UPLOADS_DIR)


def login_and_get_token(client: TestClient, username: str = "admin", password: str = "Hotel@123") -> str:
    response = client.post(
        "/api/v1/auth/login",
        json={"username": username, "password": password},
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def auth_headers(client: TestClient, username: str = "admin", password: str = "Hotel@123") -> dict[str, str]:
    return {"Authorization": f"Bearer {login_and_get_token(client, username, password)}"}
