"""Точка входа приложения: создание таблиц, middleware, маршруты, WebSocket, планировщик."""
import asyncio
import logging

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .database import Base, engine
from .seed import seed
from .scheduler import start_scheduler
from .ws import manager
from .routers import auth, users, rooms, bookings, search, reports, settings as settings_router

logging.basicConfig(level=logging.INFO)

app = FastAPI(
    title=settings.APP_NAME,
    description="Корпоративная система бронирования переговорных комнат и аудиторий. ",
    version="1.0.0",
)

# CORS — разрешаем фронтенду обращаться к API.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Маршруты.
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(rooms.router)
app.include_router(bookings.router)
app.include_router(search.router)
app.include_router(reports.router)
app.include_router(settings_router.router)


@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)
    seed()
    manager.bind_loop(asyncio.get_event_loop())
    start_scheduler()


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    """Канал обновлений календаря в реальном времени."""
    await manager.connect(ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(ws)
    except Exception:
        manager.disconnect(ws)
