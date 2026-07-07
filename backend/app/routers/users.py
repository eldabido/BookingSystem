"""Маршруты управления пользователями (администратор) и личным кабинетом."""
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user, require_admin
from ..models import User, Role, ModeratorBuilding
from ..schemas import UserCreate, UserUpdate, UserOut, NotificationSettings
from ..security import hash_password
from ..audit import log_action

router = APIRouter(prefix="/api/users", tags=["users"])


def _to_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        is_active=user.is_active,
        notify_email=user.notify_email,
        notify_telegram=user.notify_telegram,
        telegram_chat_id=user.telegram_chat_id,
        buildings=user.building_codes,
    )


@router.get("", response_model=List[UserOut])
def list_users(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return [_to_out(u) for u in db.query(User).order_by(User.id).all()]


@router.post("", response_model=UserOut, status_code=201)
def create_user(data: UserCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    if db.query(User).filter(User.email == data.email).first():
        raise HTTPException(status_code=409, detail="Пользователь с таким email уже существует")
    user = User(
        email=data.email, full_name=data.full_name,
        hashed_password=hash_password(data.password), role=data.role,
    )
    db.add(user)
    db.flush()
    if data.role == Role.moderator:
        for b in data.buildings:
            db.add(ModeratorBuilding(user_id=user.id, building=b))
    log_action(db, admin.id, "create_user", "user", user.id, {"email": data.email})
    db.commit()
    db.refresh(user)
    return _to_out(user)


@router.patch("/{user_id}", response_model=UserOut)
def update_user(user_id: int, data: UserUpdate, db: Session = Depends(get_db),
                admin: User = Depends(require_admin)):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    if data.full_name is not None:
        user.full_name = data.full_name
    if data.is_active is not None:
        user.is_active = data.is_active
    if data.password:
        user.hashed_password = hash_password(data.password)
    if data.role is not None:
        user.role = data.role
    if data.buildings is not None:
        db.query(ModeratorBuilding).filter(ModeratorBuilding.user_id == user.id).delete()
        if user.role == Role.moderator:
            for b in data.buildings:
                db.add(ModeratorBuilding(user_id=user.id, building=b))
    log_action(db, admin.id, "update_user", "user", user.id)
    db.commit()
    db.refresh(user)
    return _to_out(user)


@router.delete("/{user_id}", status_code=204)
def delete_user(user_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    if user.id == admin.id:
        raise HTTPException(status_code=400, detail="Нельзя удалить самого себя")
    db.delete(user)
    log_action(db, admin.id, "delete_user", "user", user_id)
    db.commit()


# Личный кабинет, настройки уведомлений.
@router.get("/me/notifications", response_model=NotificationSettings)
def get_notifications(user: User = Depends(get_current_user)):
    return NotificationSettings(
        notify_email=user.notify_email,
        notify_telegram=user.notify_telegram,
        telegram_chat_id=user.telegram_chat_id,
    )


@router.put("/me/notifications", response_model=NotificationSettings)
def set_notifications(data: NotificationSettings, db: Session = Depends(get_db),
                      user: User = Depends(get_current_user)):
    user.notify_email = data.notify_email
    user.notify_telegram = data.notify_telegram
    user.telegram_chat_id = data.telegram_chat_id
    db.commit()
    return data
