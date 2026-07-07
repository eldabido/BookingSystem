# Корпоративная система бронирования переговорных и аудиторий

Веб-приложение для бронирования переговорных комнат и учебных аудиторий по корпусам
кампуса. Реализовано строго по техническому заданию: календарь занятости, проверка
конфликтов, повторяющиеся брони, роли (пользователь / модератор / администратор),
уведомления (email + Telegram), поиск свободных помещений, экспорт `.ics`, отчёты с
выгрузкой в CSV/Excel, обновление в реальном времени.

---

## 1. На каком языке написано

| Часть | Язык           | Фреймворк |
|-------|----------------|-----------|
| Бэкенд (сервер, API) | **Python**     | **FastAPI** + SQLAlchemy |
| Фронтенд (интерфейс) | **JavaScript** | **React** + Vite |
| База данных | SQL            | **SQLite**|

---

## 2. Структура проекта

```
booking-system/
├── backend/            # сервер на FastAPI
│   ├── app/            # код приложения (модели, роуты, сервисы)
│   ├── requirements.txt
├── frontend/           # интерфейс на React
│   ├── src/
│   ├── package.json
└── README.md           # этот файл
```
---
## 3. Запуск

Нужно **два терминала**: один для сервера, второй для интерфейса.

**Терминал 1 — бэкенд:**
```bash
cd backend
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

pip install -r requirements.txt
copy .env.example .env        # Windows
# cp .env.example .env        # macOS/Linux

uvicorn app.main:app --reload
```
Сервер поднимется на http://localhost:8000 , документация API — http://localhost:8000/docs

**Терминал 2 — фронтенд:**
```bash
cd frontend
npm install
npm run dev
```
Интерфейс откроется на http://localhost:5173

---

## 4. Первый вход

При первом запуске автоматически создаётся администратор из настроек `.env`:

- **Email:** `admin@example.com`
- **Пароль:** `admin123`

## 5. Документация API

После запуска бэкенда:
- Swagger UI: http://localhost:8000/docs
- Схема OpenAPI: http://localhost:8000/openapi.json
