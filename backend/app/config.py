import os

from dotenv import load_dotenv

load_dotenv()


def _db_url() -> str:
    url = os.environ.get("DATABASE_URL") or "sqlite:///./fittrack.db"
    # Hosts hand out postgres:// or postgresql:// URLs; SQLAlchemy needs the psycopg3 driver name.
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url


DATABASE_URL = _db_url()
JWT_SECRET = os.environ.get("JWT_SECRET", "dev-insecure-secret-change-me-" + "x" * 20)
JWT_DAYS = int(os.environ.get("JWT_DAYS", "14"))
CORS_ORIGINS = [o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",") if o.strip()]
FIREBASE_CREDENTIALS = os.environ.get("FIREBASE_CREDENTIALS", "")
