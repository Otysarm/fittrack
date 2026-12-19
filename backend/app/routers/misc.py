from datetime import date, datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import notifier, services
from ..db import get_db
from ..deps import current_user
from ..models import Device, User
from ..schemas import DeviceIn, GoalIO, WorkoutOut

router = APIRouter()


def _today(d: date | None) -> date:
    return d or datetime.now(timezone.utc).date()


@router.get("/goals", response_model=GoalIO, tags=["Goals"])
def get_goals(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return services.get_goal(db, user)


@router.put("/goals", response_model=GoalIO, tags=["Goals"])
def put_goals(body: GoalIO, user: User = Depends(current_user), db: Session = Depends(get_db)):
    goal = services.get_goal(db, user)
    goal.daily_steps, goal.daily_calories, goal.weekly_workouts = body.daily_steps, body.daily_calories, body.weekly_workouts
    db.commit()
    return goal


@router.get("/dashboard", tags=["Progress"])
def dashboard(date: date | None = Query(None, description="User's local date (YYYY-MM-DD); defaults to UTC today"),
              user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Everything the home screen needs in one call."""
    data = services.dashboard(db, user, _today(date))
    data["recent_workouts"] = [WorkoutOut.model_validate(w) for w in data["recent_workouts"]]
    return data


@router.get("/progress", tags=["Progress"])
def progress(period: str = Query("day", pattern="^(day|week|month)$"), date: date | None = None,
             user: User = Depends(current_user), db: Session = Depends(get_db)):
    """day = last 7 days, week = last 8 weeks, month = last 6 months, plus this week's goal status."""
    return services.progress(db, user, period, _today(date))


@router.post("/devices", status_code=204, tags=["Notifications"])
def register_device(body: DeviceIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Register this phone's push token (re-assigns it if another account used it before)."""
    dev = db.scalar(select(Device).where(Device.token == body.token))
    if dev:
        dev.user_id, dev.kind, dev.platform = user.id, body.kind, body.platform
    else:
        db.add(Device(user_id=user.id, **body.model_dump()))
    db.commit()


@router.delete("/devices", status_code=204, tags=["Notifications"])
def unregister_device(token: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    dev = db.scalar(select(Device).where(Device.token == token, Device.user_id == user.id))
    if dev:
        db.delete(dev)
        db.commit()


@router.post("/notifications/test", status_code=202, tags=["Notifications"])
def test_notification(bg: BackgroundTasks, user: User = Depends(current_user), db: Session = Depends(get_db)):
    devices = services.user_devices(db, user.id)
    bg.add_task(notifier.send, devices, "FitTrack test", "Push notifications are working \U0001F44D", {})
    return {"devices": len(devices)}
