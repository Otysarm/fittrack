from datetime import date, datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import notifier
from app.db import Base, get_db
from app.main import app

TODAY = datetime.now(timezone.utc).date()


@pytest.fixture()
def client(monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def override():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override
    sent = []
    monkeypatch.setattr(notifier, "send", lambda devices, title, body, data=None: sent.append((title, body)))
    c = TestClient(app)
    c.sent = sent
    yield c
    app.dependency_overrides.clear()


def signup(c, email="a@example.com"):
    r = c.post("/api/v1/auth/register", json={"email": email, "name": "Alex", "password": "Passw0rd!x"})
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def workout(day=TODAY, **kw):
    started = datetime(day.year, day.month, day.day, 7, 30, tzinfo=timezone(timedelta(hours=2)))
    return {"type": "running", "duration_min": 30, "calories": 300, "started_at": started.isoformat(), **kw}


def test_auth_flow(client):
    h = signup(client)
    assert client.get("/api/v1/auth/me", headers=h).json()["email"] == "a@example.com"
    assert client.post("/api/v1/auth/register", json={"email": "A@example.com", "name": "x",
                                                      "password": "Passw0rd!x"}).status_code == 409
    assert client.post("/api/v1/auth/login", json={"email": "a@example.com", "password": "bad"}).status_code == 401
    assert client.post("/api/v1/auth/login", json={"email": "a@example.com", "password": "Passw0rd!x"}).status_code == 200
    assert client.get("/api/v1/workouts").status_code == 401


def test_workout_idempotency_and_local_day(client):
    h = signup(client)
    body = workout(client_id="abc-1")
    a = client.post("/api/v1/workouts", json=body, headers=h)
    b = client.post("/api/v1/workouts", json=body, headers=h)
    assert (a.status_code, b.status_code) == (201, 200) and a.json()["id"] == b.json()["id"]
    assert a.json()["day"] == TODAY.isoformat()
    assert len(client.get("/api/v1/workouts", headers=h).json()) == 1
    assert client.get("/api/v1/workouts?type=cycling", headers=h).json() == []


def test_users_are_isolated(client):
    h1, h2 = signup(client), signup(client, "b@example.com")
    wid = client.post("/api/v1/workouts", json=workout(), headers=h1).json()["id"]
    assert client.delete(f"/api/v1/workouts/{wid}", headers=h2).status_code == 404
    assert client.get("/api/v1/workouts", headers=h2).json() == []


def test_dashboard_math(client):
    h = signup(client)
    client.put("/api/v1/goals", json={"daily_steps": 10000, "daily_calories": 600, "weekly_workouts": 4}, headers=h)
    client.put("/api/v1/activity/daily", headers=h, json={"items": [
        {"day": TODAY.isoformat(), "steps": 9500, "active_calories": 400, "source": "apple_health"}]})
    client.post("/api/v1/workouts", json=workout(calories=200), headers=h)  # manual: +200 kcal
    client.post("/api/v1/workouts", json=workout(calories=999, source="apple_health"), headers=h)  # already in health total
    d = client.get(f"/api/v1/dashboard?date={TODAY}", headers=h).json()
    assert d["steps"] == {"current": 9500, "target": 10000, "pct": 95.0}
    assert d["calories"]["current"] == 600  # 400 synced + 200 manual, health workout not double counted
    assert d["week_workouts_by_type"]["running"] == 2
    assert len(d["recent_workouts"]) == 2 and len(d["last7"]) == 7


def test_progress_periods(client):
    h = signup(client)
    items = [{"day": (TODAY - timedelta(days=i)).isoformat(), "steps": 1000 * (i + 1), "active_calories": 100,
              "source": "health_connect"} for i in range(40)]
    assert client.put("/api/v1/activity/daily", json={"items": items}, headers=h).status_code == 200
    for period, n in (("day", 7), ("week", 8), ("month", 6)):
        r = client.get(f"/api/v1/progress?period={period}&date={TODAY}", headers=h).json()
        assert len(r["points"]) == n
    day = client.get(f"/api/v1/progress?period=day&date={TODAY}", headers=h).json()
    assert day["points"][-1]["steps"] == 1000 and day["points"][0]["steps"] == 7000
    assert client.get("/api/v1/progress?period=year", headers=h).status_code == 422


def test_sync_is_retry_safe(client):
    h = signup(client)
    payload = {"workouts": [workout(client_id="q1"), workout(client_id="q2")],
               "activity": [{"day": TODAY.isoformat(), "steps": 5000, "active_calories": 200, "source": "health_connect"}]}
    first = client.post("/api/v1/sync", json=payload, headers=h).json()
    again = client.post("/api/v1/sync", json=payload, headers=h).json()
    assert first == {"workouts_saved": 2, "workouts_duplicate": 0, "activity_days_saved": 1}
    assert again["workouts_saved"] == 0 and again["workouts_duplicate"] == 2
    assert len(client.get("/api/v1/workouts", headers=h).json()) == 2


def test_goal_notifications_fire_once(client):
    h = signup(client)
    client.put("/api/v1/goals", json={"daily_steps": 5000, "daily_calories": 600, "weekly_workouts": 4}, headers=h)
    act = {"items": [{"day": TODAY.isoformat(), "steps": 5200, "active_calories": 100, "source": "apple_health"}]}
    client.put("/api/v1/activity/daily", json=act, headers=h)
    client.put("/api/v1/activity/daily", json=act, headers=h)  # same data again
    assert [t for t, _ in client.sent].count("Step goal reached! \U0001F389") == 1


def test_old_backfill_does_not_notify(client):
    h = signup(client)
    old = (TODAY - timedelta(days=20)).isoformat()
    client.put("/api/v1/activity/daily", headers=h,
               json={"items": [{"day": old, "steps": 99999, "active_calories": 5000, "source": "apple_health"}]})
    assert client.sent == []


def test_devices_and_account_deletion(client):
    h = signup(client)
    assert client.post("/api/v1/devices", json={"token": "ExponentPushToken[abcdef123]", "kind": "expo",
                                                 "platform": "ios"}, headers=h).status_code == 204
    assert client.post("/api/v1/notifications/test", headers=h).json() == {"devices": 1}
    assert client.delete("/api/v1/auth/me", headers=h).status_code == 204
    assert client.get("/api/v1/auth/me", headers=h).status_code == 401


def test_validation(client):
    h = signup(client)
    assert client.post("/api/v1/workouts", json=workout(duration_min=0), headers=h).status_code == 422
    assert client.put("/api/v1/goals", json={"daily_steps": 5, "daily_calories": 600, "weekly_workouts": 4},
                      headers=h).status_code == 422


def test_docs_available(client):
    assert client.get("/docs").status_code == 200
    assert "/api/v1/sync" in client.get("/openapi.json").json()["paths"]
