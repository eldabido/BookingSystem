"""ORM-модели: пользователи, помещения, бронирования, настройки, журнал действий."""
import enum
from datetime import datetime

from sqlalchemy import (
    Column, Integer, String, Boolean, DateTime, ForeignKey, Enum, JSON, Text
)
from sqlalchemy.orm import relationship

from .database import Base


class Role(str, enum.Enum):
    user = "user"
    moderator = "moderator"
    admin = "admin"


class RoomType(str, enum.Enum):
    meeting = "meeting"        # Переговорная комната.
    lecture = "lecture"        # Лекционная аудитория.
    lab = "lab"                # Лаборатория.
    conference = "conference"  # Конференц-зал.


class BookingStatus(str, enum.Enum):
    confirmed = "confirmed"
    pending = "pending"      # Ожидает подтверждения модератором.
    rejected = "rejected"
    cancelled = "cancelled"


# Корпуса, на которые назначен модератор.

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    full_name = Column(String(255), nullable=False)
    hashed_password = Column(String(255), nullable=True)  # Хэш пароля (bcrypt).
    role = Column(Enum(Role), nullable=False, default=Role.user)
    is_active = Column(Boolean, default=True)

    # Каналы уведомлений
    telegram_chat_id = Column(String(64), nullable=True)
    notify_email = Column(Boolean, default=True)
    notify_telegram = Column(Boolean, default=False)

    created_at = Column(DateTime, default=datetime.utcnow)

    bookings = relationship("Booking", back_populates="user", cascade="all, delete")
    buildings = relationship("ModeratorBuilding", cascade="all, delete-orphan")

    @property
    def building_codes(self):
        return [b.building for b in self.buildings]


class ModeratorBuilding(Base):
    """Помогает удобно работать с назначениями корпусов модератору."""
    __tablename__ = "moderator_buildings"
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    building = Column(String(8), primary_key=True)


class Room(Base):
    __tablename__ = "rooms"
    id = Column(Integer, primary_key=True)
    name = Column(String(255), nullable=False)
    building = Column(String(8), nullable=False, index=True)
    room_type = Column(Enum(RoomType), nullable=False)
    capacity = Column(Integer, nullable=False, default=0)
    # Список оборудования: projector, tv, board, conference_call, computer.
    equipment = Column(JSON, nullable=False, default=list)
    note = Column(Text, nullable=True)
    is_blocked = Column(Boolean, default=False)  # Временная блокировка (ремонт и т.п.).
    created_at = Column(DateTime, default=datetime.utcnow)

    bookings = relationship("Booking", back_populates="room", cascade="all, delete")


class Booking(Base):
    __tablename__ = "bookings"
    id = Column(Integer, primary_key=True)
    room_id = Column(Integer, ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    participants = Column(JSON, nullable=False, default=list)  # Список email/имён.
    start_time = Column(DateTime, nullable=False, index=True)
    end_time = Column(DateTime, nullable=False, index=True)
    status = Column(Enum(BookingStatus), nullable=False, default=BookingStatus.confirmed)
    series_id = Column(String(36), nullable=True, index=True)  # Объединяет повторяющиеся бронирования.
    reminder_sent = Column(Boolean, default=False)
    version = Column(Integer, nullable=False, default=1)  # Оптимистическая блокировка.
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    room = relationship("Room", back_populates="bookings")
    user = relationship("User", back_populates="bookings")


class SystemSettings(Base):
    """Глобальные параметры системы (одна строка)."""
    __tablename__ = "system_settings"
    id = Column(Integer, primary_key=True)
    min_slot_minutes = Column(Integer, default=30)       # Минимальный интервал бронирования.
    max_booking_hours = Column(Integer, default=4)       # Максимальная длительность.
    cancel_lock_minutes = Column(Integer, default=60)    # Запрет отмены/правки менее чем за N минут.
    reminder_minutes = Column(Integer, default=60)       # За сколько минут напоминать.
    moderation_enabled = Column(Boolean, default=False)  # Режим подтверждения бронирований.


class AuditLog(Base):
    """Журнал действий пользователей (создание/изменение/удаление бронирований)."""
    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    action = Column(String(64), nullable=False)
    entity_type = Column(String(64), nullable=True)
    entity_id = Column(Integer, nullable=True)
    details = Column(JSON, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)
