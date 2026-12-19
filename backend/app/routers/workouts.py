from datetime import date, datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import notifier, services
from ..db import get_db
from ..deps import current_user
from ..models import User, Workout
from ..schemas import WorkoutIn, WorkoutOut

router = APIRouter(prefix="/workouts", tags=["Workouts"])


def create_workout(db: Session, user: User, body: WorkoutIn) -> tuple[Workout, bool]:
    """Idempotent on (user, client_id). Returns (workout, created)."""
    if body.client_id:
        existing = db.scalar(select(Workout).where(Workout.user_id == user.id, Workout.client_id == body.client_id))
        if existing:
            return existing, False
    w = Workout(user_id=user.id, **body.model_dump(exclude={"started_at"}),
                started_at=body.started_at.astimezone(timezone.utc),
                day=body.started_at.date())  # date in the offset the phone sent = the user's local day
    db.add(w)
    db.flush()
    return w, True


@router.post("", response_model=WorkoutOut, status_code=201)
def add_workout(body: WorkoutIn, response: Response, bg: BackgroundTasks,
                user: User = Depends(current_user), db: Session = Depends(get_db)):
    w, created = create_workout(db, user, body)
    db.commit()
    if not created:
        response.status_code = 200
        return w
    for title, text in services.goals_reached(db, user, w.day, datetime.now(timezone.utc).date()):
        bg.add_task(notifier.send, services.user_devices(db, user.id), title, text, {"screen": "progress"})
    return w


@router.get("", response_model=list[WorkoutOut])
def list_workouts(type: str | None = None, date_from: date | None = None, date_to: date | None = None,
                  limit: int = Query(50, ge=1, le=200), offset: int = Query(0, ge=0),
                  user: User = Depends(current_user), db: Session = Depends(get_db)):
    q = select(Workout).where(Workout.user_id == user.id)
    if type:
        q = q.where(Workout.type == type)
    if date_from:
        q = q.where(Workout.day >= date_from)
    if date_to:
        q = q.where(Workout.day <= date_to)
    return db.scalars(q.order_by(Workout.started_at.desc()).limit(limit).offset(offset)).all()


@router.delete("/{workout_id}", status_code=204)
def delete_workout(workout_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    w = db.get(Workout, workout_id)
    if not w or w.user_id != user.id:
        raise HTTPException(404, "Workout not found")
    db.delete(w)
    db.commit()
