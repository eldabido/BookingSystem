"""Уведомления: email (SMTP) и Telegram."""
import logging
from email.message import EmailMessage

import aiosmtplib
import httpx

from ..config import settings
from ..models import User, Booking, Room

log = logging.getLogger("notifications")


async def send_email(to: str, subject: str, body: str):
    if not settings.SMTP_HOST:
        log.info("SMTP не настроен — письмо '%s' для %s пропущено", subject, to)
        return
    msg = EmailMessage()
    msg["From"] = settings.SMTP_FROM
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)
    try:
        errors, response = await aiosmtplib.send(
            msg,
            hostname=settings.SMTP_HOST,
            port=settings.SMTP_PORT,
            username=settings.SMTP_USER,
            password=settings.SMTP_PASSWORD,
            start_tls=settings.SMTP_TLS,
            validate_certs=settings.SMTP_VERIFY_CERT,
        )
        log.info("Email на %s принят сервером. Ответ: %s", to, response)
        if errors:
            log.warning("SMTP отклонил получателей: %s", errors)
    except Exception as e:  # noqa: BLE001
        log.warning("Ошибка отправки email: %s", e)


async def send_telegram(chat_id: str, text: str):
    if not settings.TELEGRAM_BOT_TOKEN or not chat_id:
        return
    url = f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}/sendMessage"
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            await client.post(url, json={"chat_id": chat_id, "text": text})
    except Exception as e:  # noqa: BLE001
        log.warning("Ошибка отправки Telegram: %s", e)


async def notify_user(user: User, subject: str, body: str):
    """Отправляет уведомление по включённым у пользователя каналам."""
    if user.notify_email:
        await send_email(user.email, subject, body)
    if user.notify_telegram and user.telegram_chat_id:
        await send_telegram(user.telegram_chat_id, f"{subject}\n\n{body}")


async def notify_recipient(email: str, notify_email: bool, notify_telegram: bool,
                           telegram_chat_id: str, subject: str, body: str):
    """Версия для фоновых задач: принимает примитивы, не зависит от сессии БД."""
    if notify_email and email:
        await send_email(email, subject, body)
    if notify_telegram and telegram_chat_id:
        await send_telegram(telegram_chat_id, f"{subject}\n\n{body}")


def booking_summary(booking: Booking, room: Room) -> str:
    return (
        f"Помещение: {room.name} ({room.building})\n"
        f"Тема: {booking.title}\n"
        f"Дата: {booking.start_time:%d.%m.%Y}\n"
        f"Время: {booking.start_time:%H:%M}–{booking.end_time:%H:%M}"
    )
