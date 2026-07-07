"""Pydantic-схемы для валидации запросов и формирования ответов API."""
from datetime import datetime
from typing import Optional, List

from pydantic import BaseModel, EmailStr, Field

from .models import Role, RoomType, BookingStatus

EQUIPMENT_CODES = ["projector", "tv", "board", "conference_call", "computer"]


# Аутентификация.
class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


# Пользователи.
class UserBase(BaseModel):
    email: EmailStr
    full_name: str


class UserCreate(UserBase):
    password: str = Field(min_length=6)
    role: Role = Role.user
    buildings: List[str] = []


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    role: Optional[Role] = None
    is_active: Optional[bool] = None
    buildings: Optional[List[str]] = None
    password: Optional[str] = Field(default=None, min_length=6)


class NotificationSettings(BaseModel):
    notify_email: bool
    notify_telegram: bool
    telegram_chat_id: Optional[str] = None


class UserOut(UserBase):
    id: int
    role: Role
    is_active: bool
    notify_email: bool
    notify_telegram: bool
    telegram_chat_id: Optional[str] = None
    buildings: List[str] = []

    class Config:
        from_attributes = True


# Помещения.
class RoomBase(BaseModel):
    name: str
    building: str
    room_type: RoomType
    capacity: int = Field(ge=0)
    equipment: List[str] = []
    note: Optional[str] = None
    is_blocked: bool = False


class RoomCreate(RoomBase):
    pass


class RoomUpdate(BaseModel):
    name: Optional[str] = None
    building: Optional[str] = None
    room_type: Optional[RoomType] = None
    capacity: Optional[int] = Field(default=None, ge=0)
    equipment: Optional[List[str]] = None
    note: Optional[str] = None
    is_blocked: Optional[bool] = None


class RoomOut(RoomBase):
    id: int

    class Config:
        from_attributes = True


# Бронирования.
class RecurrenceRule(BaseModel):
    """Правило повторения: еженедельно по выбранным дням недели до даты окончания."""
    weekdays: List[int] = Field(description="0=Пн ... 6=Вс")
    until: datetime


class BookingCreate(BaseModel):
    room_id: int
    title: str
    description: Optional[str] = None
    participants: List[str] = []
    start_time: datetime
    end_time: datetime
    recurrence: Optional[RecurrenceRule] = None
    skip_conflicts: bool = False  # Для серий: пропустить конфликтные даты.


class BookingUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    participants: Optional[List[str]] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    version: int  # Для оптимистической блокировки.


class BookingOut(BaseModel):
    id: int
    room_id: int
    user_id: int
    title: str
    description: Optional[str]
    participants: List[str]
    start_time: datetime
    end_time: datetime
    status: BookingStatus
    series_id: Optional[str]
    version: int
    user_name: Optional[str] = None
    user_email: Optional[str] = None

    class Config:
        from_attributes = True


class BookingCreateResult(BaseModel):
    created: List[BookingOut]
    skipped: List[datetime] = []  # Конфликтные даты, которые были пропущены.
    conflicts: List[dict] = []    # Детали конфликтов.


# Поиск свободных помещений.
class FreeRoomQuery(BaseModel):
    start_time: datetime
    end_time: datetime
    buildings: Optional[List[str]] = None
    room_type: Optional[RoomType] = None
    min_capacity: Optional[int] = None
    equipment: Optional[List[str]] = None


# Системные настройки.
class SystemSettingsOut(BaseModel):
    min_slot_minutes: int
    max_booking_hours: int
    cancel_lock_minutes: int
    reminder_minutes: int
    moderation_enabled: bool

    class Config:
        from_attributes = True


class SystemSettingsUpdate(BaseModel):
    min_slot_minutes: Optional[int] = None
    max_booking_hours: Optional[int] = None
    cancel_lock_minutes: Optional[int] = None
    reminder_minutes: Optional[int] = None
    moderation_enabled: Optional[bool] = None
