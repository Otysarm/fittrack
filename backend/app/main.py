from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import config
from .db import Base, engine
from .routers import activity, auth, misc, workouts


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(engine)  # simple bootstrap; swap for Alembic migrations as the schema evolves
    yield


app = FastAPI(
    title="FitTrack API",
    version="1.0.0",
    description="Backend for the FitTrack mobile app: auth, workouts, goals, health-data sync, "
                "progress analytics and push notifications.",
    lifespan=lifespan,
)
app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS, allow_methods=["*"], allow_headers=["*"])

PREFIX = "/api/v1"
for r in (auth.router, workouts.router, activity.router, misc.router):
    app.include_router(r, prefix=PREFIX)


@app.get("/health", tags=["Meta"])
def health():
    return {"status": "ok"}
