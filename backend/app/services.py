"""Business logic: aggregation, goal progress, goal-reached notifications.

Calories rule: a day's calories = active calories synced from HealthKit/Health Connect
  + calories of *manually logged* workouts (health-sourced workouts are already inside the health total).
Days are the user's LOCAL calendar days (the phone sends dates / offsets), never server-UTC days."""
from collections import defaultdict
from datetime import date, timedelta
from types import SimpleNamespace

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .models import DailyActivity, Device, Goal, NotificationLog, User, Workout

EMPTY = {"steps": 0, "calories": 0, "workouts": 0, "minutes": 0}


def week_start(d: date) -> date:
    return d - timedelta(days=d.weekday())  # Monday


def daily_map(db: Session, user_id: int, start: date, end: date) -> dict[date, dict]:
    out: dict[date, dict] = defaultdict(lambda: dict(EMPTY))
    for a in db.scalars(select(DailyActivity).where(
            DailyActivity.user_id == user_id, DailyActivity.day >= start, DailyActivity.day <= end)):
        out[a.day]["steps"] += a.steps
        out[a.day]["calories"] += a.active_calories
    for w in db.scalars(select(Workout).where(
            Workout.user_id == user_id, Workout.day >= start, Workout.day <= end)):
        d = out[w.day]
        d["workouts"] += 1
        d["minutes"] += w.duration_min
        if w.source == "manual":
            d["calories"] += w.calories
    return out


def _sum(days: list[dict]) -> dict:
    return {k: sum(d[k] for d in days) for k in EMPTY}


def _pct(current: float, target: float) -> float:
    return round(100 * current / target, 1) if target else 0.0


def _month_start(d: date, back: int = 0) -> date:
    m = d.year * 12 + (d.month - 1) - back
    return date(m // 12, m % 12 + 1, 1)


def get_goal(db: Session, user: User) -> Goal:
    if user.goal is None:
        user.goal = Goal(user_id=user.id)
        db.add(user.goal)
        db.commit()
    return user.goal


def weekly_status(db: Session, user: User, today: date) -> dict:
    goal = get_goal(db, user)
    start = week_start(today)
    days = daily_map(db, user.id, start, start + timedelta(days=6))
    tot = _sum([days[start + timedelta(days=i)] if (start + timedelta(days=i)) in days else EMPTY for i in range(7)])
    items = {
        "workouts": (tot["workouts"], goal.weekly_workouts),
        "calories": (tot["calories"], goal.daily_calories * 7),
        "steps": (tot["steps"], goal.daily_steps * 7),
    }
    return {k: {"current": c, "target": t, "pct": _pct(c, t)} for k, (c, t) in items.items()}


def dashboard(db: Session, user: User, today: date) -> dict:
    goal = get_goal(db, user)
    start = week_start(today)
    days = daily_map(db, user.id, today - timedelta(days=6), max(today, start + timedelta(days=6)))
    now = days[today] if today in days else EMPTY
    by_type: dict[str, int] = defaultdict(int)
    for w in db.scalars(select(Workout).where(
            Workout.user_id == user.id, Workout.day >= start, Workout.day <= start + timedelta(days=6))):
        by_type[w.type] += 1
    recent = db.scalars(select(Workout).where(Workout.user_id == user.id)
                        .order_by(Workout.started_at.desc()).limit(3)).all()
    last7 = []
    for i in range(6, -1, -1):
        d = today - timedelta(days=i)
        v = days[d] if d in days else EMPTY
        last7.append({"date": d.isoformat(), "label": d.strftime("%a"), **v})
    return {
        "date": today.isoformat(),
        "steps": {"current": now["steps"], "target": goal.daily_steps, "pct": _pct(now["steps"], goal.daily_steps)},
        "calories": {"current": now["calories"], "target": goal.daily_calories,
                     "pct": _pct(now["calories"], goal.daily_calories)},
        "weekly": weekly_status(db, user, today),
        "week_workouts_by_type": dict(by_type),
        "recent_workouts": recent,
        "last7": last7,
    }


def progress(db: Session, user: User, period: str, today: date) -> dict:
    """period: day = last 7 days (daily points) | week = last 8 weeks | month = last 6 months."""
    if period == "day":
        buckets = [(today - timedelta(days=i)) for i in range(6, -1, -1)]
        start, end = buckets[0], today
        key = lambda d: d  # noqa: E731
        label = lambda b: b.strftime("%a")  # noqa: E731
    elif period == "week":
        buckets = [week_start(today) - timedelta(weeks=i) for i in range(7, -1, -1)]
        start, end = buckets[0], today
        key = week_start
        label = lambda b: b.strftime("%b %d").replace(" 0", " ")  # noqa: E731
    else:
        buckets = [_month_start(today, i) for i in range(5, -1, -1)]
        start, end = buckets[0], today
        key = lambda d: d.replace(day=1)  # noqa: E731
        label = lambda b: b.strftime("%b")  # noqa: E731
    days = daily_map(db, user.id, start, end)
    grouped: dict[date, list[dict]] = defaultdict(list)
    for d, v in days.items():
        grouped[key(d)].append(v)
    points = [{"date": b.isoformat(), "label": label(b), **_sum(grouped[b])} if grouped[b]
              else {"date": b.isoformat(), "label": label(b), **EMPTY} for b in buckets]
    return {"period": period, "points": points, "totals": _sum([p for p in points]),
            "weekly_status": weekly_status(db, user, today)}


def _once(db: Session, user_id: int, kind: str, period: date) -> bool:
    """True the first time (user, kind, period) is seen."""
    try:
        with db.begin_nested():
            db.add(NotificationLog(user_id=user_id, kind=kind, period=period))
        return True
    except IntegrityError:
        return False


def goals_reached(db: Session, user: User, day: date, server_today: date) -> list[tuple[str, str]]:
    """Return (title, body) for each goal newly crossed. Ignores old back-filled days."""
    if abs((server_today - day).days) > 1:
        return []
    goal = get_goal(db, user)
    d = daily_map(db, user.id, day, day)
    v = d[day] if day in d else EMPTY
    out = []
    if v["steps"] >= goal.daily_steps and _once(db, user.id, "steps_goal", day):
        out.append(("Step goal reached! \U0001F389", f"You hit {goal.daily_steps:,} steps today. Nice work."))
    if v["calories"] >= goal.daily_calories and _once(db, user.id, "calorie_goal", day):
        out.append(("Calorie goal reached! \U0001F525", f"You burned {goal.daily_calories:,} active kcal today."))
    ws = week_start(day)
    wk = weekly_status(db, user, day)["workouts"]
    if wk["current"] >= wk["target"] and _once(db, user.id, "weekly_workouts_goal", ws):
        out.append(("Weekly goal crushed! \U0001F4AA", f"{wk['current']} workouts this week - goal was {wk['target']}."))
    db.commit()
    return out


def user_devices(db: Session, user_id: int) -> list[SimpleNamespace]:
    return [SimpleNamespace(kind=d.kind, token=d.token)
            for d in db.scalars(select(Device).where(Device.user_id == user_id))]
