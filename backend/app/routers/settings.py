"""Глобальные настройки системы (администратор)."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user, require_admin
from ..models import User, SystemSettings
from ..schemas import SystemSettingsOut, SystemSettingsUpdate
from ..audit import log_action

router = APIRouter(prefix="/api/settings", tags=["settings"])


def get_settings(db: Session) -> SystemSettings:
    s = db.query(SystemSettings).first()
    if not s:
        s = SystemSettings()
        db.add(s)
        db.commit()
        db.refresh(s)
    return s


@router.get("", response_model=SystemSettingsOut)
def read_settings(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return get_settings(db)


@router.patch("", response_model=SystemSettingsOut)
def update_settings(data: SystemSettingsUpdate, db: Session = Depends(get_db),
                    admin: User = Depends(require_admin)):
    s = get_settings(db)
    for k, v in data.model_dump(exclude_unset=True).items():
        if v is not None:
            setattr(s, k, v)
    log_action(db, admin.id, "update_settings", "settings", s.id)
    db.commit()
    db.refresh(s)
    return s
