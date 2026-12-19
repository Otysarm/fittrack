from datetime import date, datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import notifier, services
from ..db import get_db
from ..deps import current_user
from ..models import DailyActivity, User
from ..schemas import ActivityBulkIn, DailyActivityIn, DailyActivityOut, SyncIn, SyncOut
from .workouts import create_workout

router = APIRouter(tags=["Activity & Sync"])


def upsert_activity(db: Session, user: User, items: list[DailyActivityIn]) -> int:
    existing = {a.day: a for a in db.scalars(select(DailyActivity).where(
        DailyActivity.user_id == user.id, DailyActivity.day.in_([i.day for i in items])))}
    for i in items:
        row = existing.get(i.day)
        if row:  # latest sync wins (health platforms report running totals for the day)
            row.steps, row.active_calories, row.source = i.steps, i.active_calories, i.source
        else:
            db.add(DailyActivity(user_id=user.id, **i.model_dump()))
    return len(items)


def _notify(db, user, bg, day: date):
    for title, text in services.goals_reached(db, user, day, datetime.now(timezone.utc).date()):
        bg.add_task(notifier.send, services.user_devices(db, user.id), title, text, {"screen": "dashboard"})


@router.put("/activity/daily", response_model=list[DailyActivityOut])
def put_daily_activity(body: ActivityBulkIn, bg: BackgroundTasks,
                       user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Bulk upsert of per-day steps/calories read from HealthKit or Health Connect."""
    if body.items:
        upsert_activity(db, user, body.items)
        db.commit()
        _notify(db, user, bg, max(i.day for i in body.items))
    return db.scalars(select(DailyActivity).where(
        DailyActivity.user_id == user.id, DailyActivity.day.in_([i.day for i in body.items]))
        .order_by(DailyActivity.day)).all()


@router.get("/activity/daily", response_model=list[DailyActivityOut])
def get_daily_activity(date_from: date, date_to: date,
                       user: User = Depends(current_user), db: Session = Depends(get_db)):
    return db.scalars(select(DailyActivity).where(
        DailyActivity.user_id == user.id, DailyActivity.day >= date_from, DailyActivity.day <= date_to)
        .order_by(DailyActivity.day)).all()


@router.post("/sync", response_model=SyncOut)
def sync(body: SyncIn, bg: BackgroundTasks, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Offline queue flush: safe to retry - workouts are de-duplicated by client_id."""
    saved = dup = 0
    latest: date | None = None
    for w in body.workouts:
        row, created = create_workout(db, user, w)
        saved, dup = saved + created, dup + (not created)
        latest = max(latest or row.day, row.day)
    days = upsert_activity(db, user, body.activity) if body.activity else 0
    if body.activity:
        latest = max([latest] + [i.day for i in body.activity]) if latest else max(i.day for i in body.activity)
    db.commit()
    if latest:
        _notify(db, user, bg, latest)
    return SyncOut(workouts_saved=saved, workouts_duplicate=dup, activity_days_saved=days)
