"""Хелпер для записи действий в журнал аудита."""
from typing import Optional

from sqlalchemy.orm import Session

from .models import AuditLog


def log_action(db: Session, user_id: Optional[int], action: str,
               entity_type: str = None, entity_id: int = None, details: dict = None):
    entry = AuditLog(
        user_id=user_id, action=action, entity_type=entity_type,
        entity_id=entity_id, details=details,
    )
    db.add(entry)
