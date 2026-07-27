"""
database.py — SQLAlchemy database connection and session management.
Uses SQLite for the PoC (mirrors PostgreSQL for production).
"""

from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

# SQLite database file for the PoC
DATABASE_URL = "sqlite:///./benefitpulse.db"

engine = create_engine(
    DATABASE_URL,
    # check_same_thread=False is required for SQLite in multi-threaded FastAPI
    connect_args={"check_same_thread": False},
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    """FastAPI dependency: yields a DB session and ensures cleanup."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
