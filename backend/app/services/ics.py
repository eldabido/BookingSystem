"""Генерация .ics-файла для экспорта бронирования в Google/Outlook/Apple Calendar."""
from datetime import datetime

from ..models import Booking, Room


def _fmt(dt: datetime) -> str:
    return dt.strftime("%Y%m%dT%H%M%S")


def booking_to_ics(booking: Booking, room: Room) -> str:
    location = f"{room.name} ({room.building})"
    description = (booking.description or "").replace("\n", "\\n")
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Booking System//RU",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "BEGIN:VEVENT",
        f"UID:booking-{booking.id}@booking-system",
        f"DTSTAMP:{_fmt(datetime.utcnow())}",
        f"DTSTART:{_fmt(booking.start_time)}",
        f"DTEND:{_fmt(booking.end_time)}",
        f"SUMMARY:{booking.title}",
        f"DESCRIPTION:{description}",
        f"LOCATION:{location}",
        "END:VEVENT",
        "END:VCALENDAR",
    ]
    return "\r\n".join(lines)
