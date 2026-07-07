"""Создание стартовых данных при первом запуске: администратор, настройки, демо-помещения."""
import logging

from .database import SessionLocal
from .config import settings
from .models import User, Role, SystemSettings, Room, RoomType
from .security import hash_password

log = logging.getLogger("seed")


def seed():
    db = SessionLocal()
    try:
        # Системные настройки.
        if not db.query(SystemSettings).first():
            db.add(SystemSettings())

        # Стартовый администратор.
        if not db.query(User).filter(User.email == settings.FIRST_ADMIN_EMAIL).first():
            admin = User(
                email=settings.FIRST_ADMIN_EMAIL,
                full_name=settings.FIRST_ADMIN_NAME,
                hashed_password=hash_password(settings.FIRST_ADMIN_PASSWORD),
                role=Role.admin,
            )
            db.add(admin)
            log.info("Создан администратор: %s", settings.FIRST_ADMIN_EMAIL)

        # Стартовые помещения.
        if not db.query(Room).first():
            db.add_all([
                Room(name="Переговорная 305", building="R", room_type=RoomType.meeting,
                     capacity=8, equipment=["projector", "board", "conference_call"],
                     note="Рядом с лифтом"),
                Room(name="Аудитория R-401", building="R", room_type=RoomType.lecture,
                     capacity=60, equipment=["projector", "computer", "board"]),
                Room(name="Лаборатория S-110", building="S", room_type=RoomType.lab,
                     capacity=20, equipment=["computer", "board"]),
                Room(name="Конференц-зал T-001", building="T", room_type=RoomType.conference,
                     capacity=120, equipment=["projector", "tv", "conference_call"]),
            ])
        db.commit()
    finally:
        db.close()
