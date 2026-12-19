from datetime import date, datetime, timezone

from sqlalchemy import Date, DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(100))
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    goal: Mapped["Goal"] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")
    workouts: Mapped[list["Workout"]] = relationship(cascade="all, delete-orphan")
    activity: Mapped[list["DailyActivity"]] = relationship(cascade="all, delete-orphan")
    devices: Mapped[list["Device"]] = relationship(cascade="all, delete-orphan")
    notification_logs: Mapped[list["NotificationLog"]] = relationship(cascade="all, delete-orphan")


class Goal(Base):
    __tablename__ = "goals"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    daily_steps: Mapped[int] = mapped_column(Integer, default=10000)
    daily_calories: Mapped[int] = mapped_column(Integer, default=600)  # active kcal
    weekly_workouts: Mapped[int] = mapped_column(Integer, default=4)
    user: Mapped[User] = relationship(back_populates="goal")


class Workout(Base):
    __tablename__ = "workouts"
    __table_args__ = (UniqueConstraint("user_id", "client_id", name="uq_workout_client_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    client_id: Mapped[str | None] = mapped_column(String(64), nullable=True)  # idempotency key from the phone
    type: Mapped[str] = mapped_column(String(20))
    title: Mapped[str | None] = mapped_column(String(100), nullable=True)
    duration_min: Mapped[int] = mapped_column(Integer)
    calories: Mapped[int] = mapped_column(Integer, default=0)
    distance_km: Mapped[float | None] = mapped_column(nullable=True)
    avg_heart_rate: Mapped[int | None] = mapped_column(nullable=True)
    notes: Mapped[str | None] = mapped_column(String(500), nullable=True)
    source: Mapped[str] = mapped_column(String(20), default="manual")
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    day: Mapped[date] = mapped_column(Date, index=True)  # the user's LOCAL calendar day
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class DailyActivity(Base):
    """One row per user per day: steps + active calories synced from HealthKit / Health Connect."""
    __tablename__ = "daily_activity"
    __table_args__ = (UniqueConstraint("user_id", "day", name="uq_activity_user_day"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    day: Mapped[date] = mapped_column(Date)
    steps: Mapped[int] = mapped_column(Integer, default=0)
    active_calories: Mapped[int] = mapped_column(Integer, default=0)
    source: Mapped[str] = mapped_column(String(20), default="manual")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class Device(Base):
    __tablename__ = "devices"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    token: Mapped[str] = mapped_column(String(300), unique=True)
    kind: Mapped[str] = mapped_column(String(10))  # "expo" | "fcm"
    platform: Mapped[str] = mapped_column(String(10))


class NotificationLog(Base):
    """Guarantees each goal notification is sent once per day/week."""
    __tablename__ = "notification_log"
    __table_args__ = (UniqueConstraint("user_id", "kind", "period", name="uq_notification_once"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(30))
    period: Mapped[date] = mapped_column(Date)
