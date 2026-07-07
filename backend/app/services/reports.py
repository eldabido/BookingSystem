"""Отчётность: статистика использования помещений и экспорт в CSV/Excel."""
import csv
import io
from datetime import datetime
from typing import Optional

from openpyxl import Workbook
from sqlalchemy.orm import Session

from ..models import Booking, Room, BookingStatus


def usage_stats(db: Session, start: datetime, end: datetime, building: Optional[str] = None):
    """Считает загрузку, среднюю длительность и популярность помещений за период."""
    period_hours = max((end - start).total_seconds() / 3600.0, 0.0001)

    rooms_q = db.query(Room)
    if building:
        rooms_q = rooms_q.filter(Room.building == building)
    rooms = rooms_q.all()

    rows = []
    for room in rooms:
        bookings = (
            db.query(Booking)
            .filter(Booking.room_id == room.id)
            .filter(Booking.status == BookingStatus.confirmed)
            .filter(Booking.start_time < end)
            .filter(Booking.end_time > start)
            .all()
        )
        total_hours = 0.0
        for b in bookings:
            b_start = max(b.start_time, start)
            b_end = min(b.end_time, end)
            total_hours += max((b_end - b_start).total_seconds() / 3600.0, 0)
        count = len(bookings)
        avg_minutes = (total_hours * 60 / count) if count else 0
        rows.append({
            "room_id": room.id,
            "room_name": room.name,
            "building": room.building,
            "room_type": room.room_type.value,
            "bookings_count": count,
            "load_percent": round(total_hours / period_hours * 100, 1),
            "avg_duration_minutes": round(avg_minutes, 1),
            "total_hours": round(total_hours, 1),
        })
    rows.sort(key=lambda r: r["load_percent"], reverse=True)
    return rows


def to_csv(rows) -> bytes:
    buf = io.StringIO()
    fields = ["room_name", "building", "room_type", "bookings_count",
              "load_percent", "avg_duration_minutes", "total_hours"]
    writer = csv.DictWriter(buf, fieldnames=fields, extrasaction="ignore")
    writer.writeheader()
    for r in rows:
        writer.writerow(r)
    return buf.getvalue().encode("utf-8-sig")


def to_xlsx(rows) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "Загрузка помещений"
    headers = ["Помещение", "Корпус", "Тип", "Бронирований",
               "Загрузка, %", "Ср. длительность, мин", "Часов всего"]
    ws.append(headers)
    for r in rows:
        ws.append([
            r["room_name"], r["building"], r["room_type"], r["bookings_count"],
            r["load_percent"], r["avg_duration_minutes"], r["total_hours"],
        ])
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()
