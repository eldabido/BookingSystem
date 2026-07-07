"""Маршруты бронирований: создание (с проверкой конфликтов, повторениями, модерацией,
оптимистической блокировкой), просмотр календаря, редактирование, отмена, модерация, экспорт .ics."""
import uuid
from datetime import datetime, timedelta
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, BackgroundTasks
from fastapi.responses import Response
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user, can_moderate_building
from ..models import User, Room, Booking, BookingStatus, Role
from ..schemas import BookingCreate, BookingUpdate, BookingOut, BookingCreateResult
from ..services.conflicts import find_conflicts
from ..services.recurrence import expand_occurrences
from ..services.ics import booking_to_ics
from ..services import notifications as notif
from ..audit import log_action
from ..ws import notify_change
from .settings import get_settings

router = APIRouter(prefix="/api/bookings", tags=["bookings"])


# Сериализация с учётом прав просмотра.
def serialize(booking: Booking, viewer: User) -> BookingOut:
    out = BookingOut.model_validate(booking)
    privileged = (
        viewer.id == booking.user_id
        or can_moderate_building(viewer, booking.room.building)
    )
    if privileged:
        out.user_name = booking.user.full_name if booking.user else None
        out.user_email = booking.user.email if booking.user else None
    else:
        # Рядовой пользователь видит занятость и тему.
        out.description = None
        out.participants = []
        out.user_name = None
        out.user_email = None
    return out


def _validate_interval(start: datetime, end: datetime, settings_row):
    if end <= start:
        raise HTTPException(status_code=400, detail="Окончание должно быть позже начала")
    minutes = (end - start).total_seconds() / 60
    if minutes < settings_row.min_slot_minutes:
        raise HTTPException(
            status_code=400,
            detail=f"Минимальная длительность — {settings_row.min_slot_minutes} мин",
        )
    if minutes > settings_row.max_booking_hours * 60:
        raise HTTPException(
            status_code=400,
            detail=f"Максимальная длительность — {settings_row.max_booking_hours} ч",
        )


def _conflict_detail(b: Booking) -> dict:
    return {
        "booking_id": b.id,
        "title": b.title,
        "start_time": b.start_time.isoformat(),
        "end_time": b.end_time.isoformat(),
    }


# Создание.
@router.post("", response_model=BookingCreateResult, status_code=201)
def create_booking(data: BookingCreate, background: BackgroundTasks,
                   db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    room = db.get(Room, data.room_id)
    if not room:
        raise HTTPException(status_code=404, detail="Помещение не найдено")
    if room.is_blocked:
        raise HTTPException(status_code=400, detail="Помещение временно заблокировано для бронирования")

    settings_row = get_settings(db)
    _validate_interval(data.start_time, data.end_time, settings_row)

    # Список интервалов.
    if data.recurrence:
        occurrences = expand_occurrences(data.start_time, data.end_time, data.recurrence)
        series_id = str(uuid.uuid4())
    else:
        occurrences = [(data.start_time, data.end_time)]
        series_id = None

    # Проверка конфликтов.
    to_create = []
    skipped = []
    conflicts = []
    for s, e in occurrences:
        found = find_conflicts(db, room.id, s, e)
        if found:
            if data.recurrence and data.skip_conflicts:
                skipped.append(s)
                continue
            conflicts.extend(_conflict_detail(b) for b in found)
            if not data.recurrence:
                # Одиночное бронирование при конфликте - сразу отказ.
                raise HTTPException(
                    status_code=409,
                    detail={"message": "Выбранное время занято", "conflicts": conflicts},
                )
        else:
            to_create.append((s, e))

    # Серия: если есть конфликты и не выбран пропуск - ничего не создаём, возвращаем конфликты.
    if data.recurrence and conflicts and not data.skip_conflicts:
        return BookingCreateResult(created=[], skipped=[], conflicts=conflicts)

    if not to_create:
        raise HTTPException(status_code=409, detail="Нет доступных слотов для бронирования")

    status = BookingStatus.pending if settings_row.moderation_enabled else BookingStatus.confirmed

    created_objs = []
    for s, e in to_create:
        # Повторная проверка прямо перед вставкой - оптимистическая блокировка.
        if find_conflicts(db, room.id, s, e):
            continue
        b = Booking(
            room_id=room.id, user_id=user.id, title=data.title,
            description=data.description, participants=data.participants,
            start_time=s, end_time=e, status=status, series_id=series_id,
        )
        db.add(b)
        created_objs.append(b)

    if not created_objs:
        raise HTTPException(status_code=409, detail="Слот был занят другим пользователем")

    log_action(db, user.id, "create_booking", "room", room.id,
               {"count": len(created_objs), "series": series_id})
    db.commit()
    for b in created_objs:
        db.refresh(b)

    notify_change("booking_created", {"room_id": room.id})

    # Уведомления.
    for b in created_objs:
        body = notif.booking_summary(b, room)
        if status == BookingStatus.confirmed:
            subject = "Бронирование создано"
        else:
            subject = "Бронирование создано и ожидает подтверждения"
        background.add_task(notif.notify_recipient, user.email, user.notify_email,
                            user.notify_telegram, user.telegram_chat_id, subject, body)
        # Уведомление модераторам, если включена модерация.
        if status == BookingStatus.pending:
            mods = (
                db.query(User)
                .filter(User.is_active == True)  # noqa: E712
                .filter(User.role.in_([Role.moderator, Role.admin]))
                .all()
            )
            for m in mods:
                if m.role == Role.admin or room.building in m.building_codes:
                    background.add_task(
                        notif.notify_recipient, m.email, m.notify_email,
                        m.notify_telegram, m.telegram_chat_id,
                        "Новая заявка на бронирование", body)

    return BookingCreateResult(
        created=[serialize(b, user) for b in created_objs],
        skipped=skipped, conflicts=[],
    )


# Просмотр календаря.
@router.get("", response_model=List[BookingOut])
def list_bookings(
    db: Session = Depends(get_db), user: User = Depends(get_current_user),
    room_id: Optional[int] = None,
    building: Optional[str] = None,
    start: Optional[datetime] = None,
    end: Optional[datetime] = None,
):
    """Бронирования в заданном диапазоне (для календаря)."""
    q = db.query(Booking).filter(Booking.status != BookingStatus.cancelled)
    q = q.filter(Booking.status != BookingStatus.rejected)
    if room_id:
        q = q.filter(Booking.room_id == room_id)
    if building:
        q = q.join(Room).filter(Room.building == building)
    if start:
        q = q.filter(Booking.end_time > start)
    if end:
        q = q.filter(Booking.start_time < end)
    bookings = q.order_by(Booking.start_time).all()
    return [serialize(b, user) for b in bookings]


@router.get("/mine", response_model=List[BookingOut])
def my_bookings(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    bookings = (
        db.query(Booking).filter(Booking.user_id == user.id)
        .order_by(Booking.start_time.desc()).all()
    )
    return [serialize(b, user) for b in bookings]


@router.get("/pending", response_model=List[BookingOut])
def pending_bookings(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Заявки, ожидающие подтверждения."""
    if user.role == Role.user:
        raise HTTPException(status_code=403, detail="Недостаточно прав")
    q = db.query(Booking).filter(Booking.status == BookingStatus.pending).join(Room)
    if user.role == Role.moderator:
        q = q.filter(Room.building.in_(user.building_codes or [""]))
    bookings = q.order_by(Booking.start_time).all()
    return [serialize(b, user) for b in bookings]


# Редактирование.
@router.patch("/{booking_id}", response_model=BookingOut)
def update_booking(booking_id: int, data: BookingUpdate, background: BackgroundTasks,
                   db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    b = db.get(Booking, booking_id)
    if not b:
        raise HTTPException(status_code=404, detail="Бронирование не найдено")

    is_owner = b.user_id == user.id
    is_mod = can_moderate_building(user, b.room.building)
    if not (is_owner or is_mod):
        raise HTTPException(status_code=403, detail="Нет прав на изменение")

    # Оптимистическая блокировка.
    if data.version != b.version:
        raise HTTPException(status_code=409, detail="Бронирование было изменено, обновите данные")

    settings_row = get_settings(db)
    # Ограничение по времени (модератор и админ обходят).
    if is_owner and not is_mod:
        lock = timedelta(minutes=settings_row.cancel_lock_minutes)
        if b.start_time - datetime.now() < lock:
            raise HTTPException(
                status_code=400,
                detail=f"Изменение невозможно менее чем за {settings_row.cancel_lock_minutes} мин до начала",
            )

    new_start = data.start_time or b.start_time
    new_end = data.end_time or b.end_time
    if data.start_time or data.end_time:
        _validate_interval(new_start, new_end, settings_row)
        if find_conflicts(db, b.room_id, new_start, new_end, exclude_booking_id=b.id):
            raise HTTPException(status_code=409, detail="Новое время пересекается с другим бронированием")
        b.start_time = new_start
        b.end_time = new_end

    if data.title is not None:
        b.title = data.title
    if data.description is not None:
        b.description = data.description
    if data.participants is not None:
        b.participants = data.participants
    b.version += 1

    log_action(db, user.id, "update_booking", "booking", b.id)
    db.commit()
    db.refresh(b)

    notify_change("booking_updated", {"room_id": b.room_id})
    owner = b.user
    body = notif.booking_summary(b, b.room)
    background.add_task(notif.notify_recipient, owner.email, owner.notify_email,
                        owner.notify_telegram, owner.telegram_chat_id,
                        "Бронирование изменено", body)
    return serialize(b, user)


# Отмена пользователем.
@router.post("/{booking_id}/cancel", response_model=BookingOut)
def cancel_booking(booking_id: int, background: BackgroundTasks,
                   db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    b = db.get(Booking, booking_id)
    if not b:
        raise HTTPException(status_code=404, detail="Бронирование не найдено")
    is_owner = b.user_id == user.id
    is_mod = can_moderate_building(user, b.room.building)
    if not (is_owner or is_mod):
        raise HTTPException(status_code=403, detail="Нет прав на отмену")

    settings_row = get_settings(db)
    if is_owner and not is_mod:
        lock = timedelta(minutes=settings_row.cancel_lock_minutes)
        if b.start_time - datetime.now() < lock:
            raise HTTPException(
                status_code=400,
                detail=f"Отмена невозможна менее чем за {settings_row.cancel_lock_minutes} мин до начала",
            )
    b.status = BookingStatus.cancelled
    b.version += 1
    log_action(db, user.id, "cancel_booking", "booking", b.id)
    db.commit()
    db.refresh(b)

    notify_change("booking_cancelled", {"room_id": b.room_id})
    owner = b.user
    body = notif.booking_summary(b, b.room)
    background.add_task(notif.notify_recipient, owner.email, owner.notify_email,
                        owner.notify_telegram, owner.telegram_chat_id,
                        "Бронирование отменено", body)
    return serialize(b, user)


# Модерация (подтверждение).
@router.post("/{booking_id}/moderate", response_model=BookingOut)
def moderate_booking(booking_id: int, background: BackgroundTasks,
                     approve: bool = Query(...),
                     db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    b = db.get(Booking, booking_id)
    if not b:
        raise HTTPException(status_code=404, detail="Бронирование не найдено")
    if not can_moderate_building(user, b.room.building):
        raise HTTPException(status_code=403, detail="Нет прав модерации в этом корпусе")
    b.status = BookingStatus.confirmed if approve else BookingStatus.rejected
    b.version += 1
    log_action(db, user.id, "moderate_booking", "booking", b.id, {"approve": approve})
    db.commit()
    db.refresh(b)

    notify_change("booking_moderated", {"room_id": b.room_id})
    owner = b.user
    subject = "Бронирование подтверждено" if approve else "Бронирование отклонено"
    background.add_task(notif.notify_recipient, owner.email, owner.notify_email,
                        owner.notify_telegram, owner.telegram_chat_id,
                        subject, notif.booking_summary(b, b.room))
    return serialize(b, user)


# Удаление брони (модератор и админ).
@router.delete("/{booking_id}", status_code=204)
def delete_booking(booking_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    b = db.get(Booking, booking_id)
    if not b:
        raise HTTPException(status_code=404, detail="Бронирование не найдено")
    if not can_moderate_building(user, b.room.building):
        raise HTTPException(status_code=403, detail="Удаление доступно модератору или администратору")
    room_id = b.room_id
    db.delete(b)
    log_action(db, user.id, "delete_booking", "booking", booking_id)
    db.commit()
    notify_change("booking_deleted", {"room_id": room_id})


# Экспорт в .ics.
@router.get("/{booking_id}/ics")
def export_ics(booking_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    b = db.get(Booking, booking_id)
    if not b:
        raise HTTPException(status_code=404, detail="Бронирование не найдено")
    content = booking_to_ics(b, b.room)
    return Response(
        content=content, media_type="text/calendar",
        headers={"Content-Disposition": f'attachment; filename="booking-{b.id}.ics"'},
    )
