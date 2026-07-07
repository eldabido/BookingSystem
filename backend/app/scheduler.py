"""Фоновый планировщик: рассылка напоминаний за N минут до начала бронирования."""
import asyncio
import logging
from datetime import datetime, timedelta

from apscheduler.schedulers.background import BackgroundScheduler

from .database import SessionLocal
from .models import Booking, BookingStatus
from .services import notifications as notif
from .routers.settings import get_settings

log = logging.getLogger("scheduler")
scheduler = BackgroundScheduler()


def _send_reminders():
    db = SessionLocal()
    try:
        settings_row = get_settings(db)
        now = datetime.now()
        window_end = now + timedelta(minutes=settings_row.reminder_minutes)
        upcoming = (
            db.query(Booking)
            .filter(Booking.status == BookingStatus.confirmed)
            .filter(Booking.reminder_sent == False)
            .filter(Booking.start_time > now)
            .filter(Booking.start_time <= window_end)
            .all()
        )
        for b in upcoming:
            user = b.user
            room = b.room
            body = notif.booking_summary(b, room)
            try:
                asyncio.run(notif.notify_recipient(
                    user.email, user.notify_email, user.notify_telegram,
                    user.telegram_chat_id, "Напоминание о бронировании", body))
            except Exception as e:
                log.warning("Не удалось отправить напоминание: %s", e)
            b.reminder_sent = True
        if upcoming:
            db.commit()
    except Exception as e:
        log.warning("Ошибка планировщика напоминаний: %s", e)
    finally:
        db.close()


def start_scheduler():
    scheduler.add_job(_send_reminders, "interval", minutes=1, id="reminders",
                      replace_existing=True)
    scheduler.start()
