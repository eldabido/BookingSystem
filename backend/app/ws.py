"""Менеджер WebSocket-соединений: рассылка изменений календаря всем клиентам."""
import asyncio
import json
import logging
from typing import List, Optional

from fastapi import WebSocket

log = logging.getLogger("ws")


class ConnectionManager:
    def __init__(self):
        self.active: List[WebSocket] = []
        self.loop: Optional[asyncio.AbstractEventLoop] = None

    def bind_loop(self, loop: asyncio.AbstractEventLoop):
        """Сохраняем главный event loop, чтобы слать сообщения из синхронных роутов."""
        self.loop = loop

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.active.append(ws)

    def disconnect(self, ws: WebSocket):
        if ws in self.active:
            self.active.remove(ws)

    async def _broadcast(self, message: str):
        for ws in list(self.active):
            try:
                await ws.send_text(message)
            except Exception:  # noqa: BLE001
                self.disconnect(ws)


manager = ConnectionManager()


def notify_change(event: str, payload: dict):
    """Рассылает событие изменения календаря всем подключённым клиентам.
    Безопасно вызывается из синхронного кода (роутеров в threadpool)."""
    message = json.dumps({"event": event, "payload": payload}, default=str)
    if manager.loop and manager.loop.is_running():
        asyncio.run_coroutine_threadsafe(manager._broadcast(message), manager.loop)
    else:
        log.debug("event loop недоступен, событие '%s' не разослано", event)
