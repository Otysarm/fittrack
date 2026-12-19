from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

WorkoutType = Literal["running", "cycling", "strength", "swimming", "walking", "yoga", "other"]
Source = Literal["manual", "apple_health", "health_connect"]


class RegisterIn(BaseModel):
    email: EmailStr
    name: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=8, max_length=72)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(max_length=72)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    name: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class WorkoutIn(BaseModel):
    client_id: str | None = Field(default=None, max_length=64, description="Idempotency key generated on the phone")
    type: WorkoutType
    title: str | None = Field(default=None, max_length=100)
    duration_min: int = Field(ge=1, le=1440)
    calories: int = Field(default=0, ge=0, le=20000)
    distance_km: float | None = Field(default=None, ge=0, le=1000)
    avg_heart_rate: int | None = Field(default=None, ge=30, le=250)
    notes: str | None = Field(default=None, max_length=500)
    started_at: datetime = Field(description="ISO-8601 with the user's UTC offset, e.g. 2026-11-27T07:30:00+02:00")
    source: Source = "manual"


class WorkoutOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    client_id: str | None
    type: str
    title: str | None
    duration_min: int
    calories: int
    distance_km: float | None
    avg_heart_rate: int | None
    notes: str | None
    source: str
    started_at: datetime
    day: date


class GoalIO(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    daily_steps: int = Field(ge=1000, le=100000)
    daily_calories: int = Field(ge=50, le=20000)
    weekly_workouts: int = Field(ge=1, le=21)


class DailyActivityIn(BaseModel):
    day: date
    steps: int = Field(ge=0, le=200000)
    active_calories: int = Field(ge=0, le=20000)
    source: Source = "manual"


class DailyActivityOut(DailyActivityIn):
    model_config = ConfigDict(from_attributes=True)


class ActivityBulkIn(BaseModel):
    items: list[DailyActivityIn] = Field(max_length=120)


class SyncIn(BaseModel):
    """Everything the phone queued while offline, in one request."""
    workouts: list[WorkoutIn] = Field(default_factory=list, max_length=200)
    activity: list[DailyActivityIn] = Field(default_factory=list, max_length=120)


class SyncOut(BaseModel):
    workouts_saved: int
    workouts_duplicate: int
    activity_days_saved: int


class DeviceIn(BaseModel):
    token: str = Field(min_length=10, max_length=300)
    kind: Literal["expo", "fcm"] = "expo"
    platform: Literal["ios", "android", "web"] = "android"
