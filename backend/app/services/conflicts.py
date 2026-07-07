"""Проверка пересечения бронирований по времени для одного помещения."""
from datetime import datetime
from typing import Optional, List

from sqlalchemy.orm import Session

from ..models import Booking, BookingStatus


ACTIVE_STATUSES = [BookingStatus.confirmed, BookingStatus.pending]


def find_conflicts(
    db: Session,
    room_id: int,
    start: datetime,
    end: datetime,
    exclude_booking_id: Optional[int] = None,
) -> List[Booking]:
    """Возвращает активные бронирования помещения, пересекающиеся с интервалом [start, end)."""
    q = (
        db.query(Booking)
        .filter(Booking.room_id == room_id)
        .filter(Booking.status.in_(ACTIVE_STATUSES))
        .filter(Booking.start_time < end)
        .filter(Booking.end_time > start)
    )
    if exclude_booking_id is not None:
        q = q.filter(Booking.id != exclude_booking_id)
    return q.all()
