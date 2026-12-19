"""Fill a demo account with ~60 days of realistic data (great for screenshots).
   python seed.py            -> demo@fittrack.app / Demo1234!
Re-running resets that account's data."""
import random
from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from app.db import Base, SessionLocal, engine
from app.models import DailyActivity, Goal, User, Workout
from app.security import hash_password

random.seed(7)
Base.metadata.create_all(engine)
EMAIL = "demo@fittrack.app"
TYPES = [("running", "Morning run", 6.0, 10), ("cycling", "Evening ride", 18.0, 7.5), ("strength", "Gym - upper body", None, 6)]

with SessionLocal() as db:
    old = db.scalar(select(User).where(User.email == EMAIL))
    if old:
        db.delete(old)
        db.commit()
    user = User(email=EMAIL, name="Alex Morgan", password_hash=hash_password("Demo1234!"))
    user.goal = Goal(daily_steps=10000, daily_calories=600, weekly_workouts=4)
    db.add(user)
    db.commit()
    today = datetime.now(timezone.utc).date()
    for i in range(60, -1, -1):
        day = today - timedelta(days=i)
        weekend = day.weekday() >= 5
        steps = int(random.gauss(8200 if not weekend else 10500, 1800)) + (i == 0) * 0
        steps = 9500 if i == 0 else max(2500, steps)
        cals = 400 if i == 0 else max(180, int(steps * 0.045 + random.gauss(0, 40)))
        db.add(DailyActivity(user_id=user.id, day=day, steps=steps, active_calories=cals, source="apple_health"))
        if random.random() < (0.7 if i else 1.0):
            kind, title, km, kcal_per_10 = random.choice(TYPES)
            mins = random.choice([25, 30, 40, 45, 60])
            if i == 0:
                kind, title, km, kcal_per_10, mins = "running", "Morning run", 6.0, 10, 30
            started = datetime(day.year, day.month, day.day, random.choice([7, 12, 18]), 15, tzinfo=timezone.utc)
            db.add(Workout(user_id=user.id, client_id=f"seed-{i}", type=kind, title=title, duration_min=mins,
                           calories=int(mins / 10 * kcal_per_10 * 4.5) if kind != "strength" else mins * 6,
                           distance_km=round(km * mins / 40, 1) if km else None,
                           avg_heart_rate=random.randint(118, 165), source="manual", started_at=started, day=day))
    db.commit()
    print(f"Seeded {EMAIL} / Demo1234!  (61 days of activity + workouts)")
