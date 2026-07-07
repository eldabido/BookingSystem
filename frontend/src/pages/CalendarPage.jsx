import React, { useEffect, useRef, useState } from "react";
import api, { errMessage, ROOM_TYPES, EQUIPMENT, STATUS_LABELS, roomTypeLabel } from "../api";
import { useAuth } from "../auth.jsx";
import BookingModal from "../components/BookingModal.jsx";
import Modal from "../components/Modal.jsx";
import {
  startOfWeek, addDays, addMinutes, toLocalISO, fmtDate, fmtTime,
  userColor, pad,
} from "../dateutils";

const DAY_START = 8 * 60;   // 08:00.
const DAY_END = 20 * 60;    // 20:00.
const SLOT = 30;            // Минуты.
const SLOT_H = 26;          // px.
const SLOTS = (DAY_END - DAY_START) / SLOT;

export default function CalendarPage() {
  const { user } = useAuth();
  const [buildings, setBuildings] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [roomId, setRoomId] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [weekStart, setWeekStart] = useState(startOfWeek(new Date()));
  const [view, setView] = useState("week");
  const [filters, setFilters] = useState({ building: "", type: "", minCap: "", equipment: [] });
  const [newSlot, setNewSlot] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const wsRef = useRef(null);

  const room = rooms.find((r) => r.id === roomId) || null;
  const days = view === "day" ? [weekStart] : Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const rangeStart = days[0];
  const rangeEnd = addDays(days[days.length - 1], 1);

  // Загрузка списков.
  useEffect(() => {
    api.get("/api/rooms/buildings").then((r) => setBuildings(r.data)).catch(() => {});
  }, []);

  async function loadRooms() {
    const params = new URLSearchParams();
    if (filters.building) params.append("buildings", filters.building);
    if (filters.type) params.append("room_type", filters.type);
    if (filters.minCap) params.append("min_capacity", filters.minCap);
    filters.equipment.forEach((e) => params.append("equipment", e));
    const { data } = await api.get("/api/rooms?" + params.toString());
    setRooms(data);
    if (!data.find((r) => r.id === roomId)) setRoomId(data[0]?.id ?? null);
  }
  useEffect(() => { loadRooms(); }, [filters]);

  // Загрузка бронирований выбранного помещения.
  async function loadBookings() {
    if (!roomId) { setBookings([]); return; }
    const params = new URLSearchParams({
      room_id: roomId,
      start: toLocalISO(rangeStart),
      end: toLocalISO(rangeEnd),
    });
    const { data } = await api.get("/api/bookings?" + params.toString());
    setBookings(data);
  }
  useEffect(() => { loadBookings(); }, [roomId, weekStart, view]);

  // WebSocket: обновление в реальном времени.
  useEffect(() => {
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${proto}://${location.host}/ws`);
    ws.onmessage = (msg) => {
      try {
        const { payload } = JSON.parse(msg.data);
        if (!payload || payload.room_id === roomId) loadBookings();
      } catch {}
    };
    wsRef.current = ws;
    return () => ws.close();
  }, [roomId, weekStart, view]);

  function eventsForDay(day) {
    const dayStr = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
    return bookings.filter((b) => b.start_time.slice(0, 10) === dayStr);
  }

  function slotDateTime(day, slotIndex) {
    const d = new Date(day);
    const minutes = DAY_START + slotIndex * SLOT;
    d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
    return d;
  }

  function onSlotClick(day, slotIndex) {
    if (!room || room.is_blocked) return;
    const start = slotDateTime(day, slotIndex);
    if (start < new Date()) return; // Нельзя бронировать в прошлом.
    setNewSlot({ start, end: addMinutes(start, SLOT) });
  }

  function eventStyle(b) {
    const s = new Date(b.start_time);
    const e = new Date(b.end_time);
    const top = ((s.getHours() * 60 + s.getMinutes()) - DAY_START) / SLOT * SLOT_H;
    const height = Math.max((e - s) / 60000 / SLOT * SLOT_H - 2, 16);
    return { top: `${top}px`, height: `${height}px`, background: userColor(b.user_id) };
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Календарь доступности</h1>
          <p className="muted" style={{ margin: 0 }}>Выберите свободный слот, чтобы забронировать помещение</p>
        </div>
      </div>

      {/* Фильтры. */}
      <div className="toolbar">
        <div className="field">
          <label>Корпус</label>
          <select value={filters.building} onChange={(e) => setFilters({ ...filters, building: e.target.value })}>
            <option value="">Все</option>
            {buildings.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Тип</label>
          <select value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })}>
            <option value="">Любой</option>
            {ROOM_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div className="field" style={{ maxWidth: 130 }}>
          <label>Вместимость от</label>
          <input type="number" min="0" value={filters.minCap}
                 onChange={(e) => setFilters({ ...filters, minCap: e.target.value })} />
        </div>
        <div className="field">
          <label>Оборудование</label>
          <select value="" onChange={(e) => {
            const v = e.target.value;
            if (v && !filters.equipment.includes(v)) setFilters({ ...filters, equipment: [...filters.equipment, v] });
          }}>
            <option value="">Добавить…</option>
            {EQUIPMENT.map((eq) => <option key={eq.value} value={eq.value}>{eq.label}</option>)}
          </select>
        </div>
      </div>
      {filters.equipment.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          {filters.equipment.map((eq) => (
            <button key={eq} className="small" style={{ marginRight: 6 }}
                    onClick={() => setFilters({ ...filters, equipment: filters.equipment.filter((x) => x !== eq) })}>
              {EQUIPMENT.find((x) => x.value === eq)?.label} ✕
            </button>
          ))}
        </div>
      )}

      {/* Выбор помещения и навигация. */}
      <div className="toolbar">
        <div className="field" style={{ minWidth: 260 }}>
          <label>Помещение</label>
          <select value={roomId || ""} onChange={(e) => setRoomId(Number(e.target.value))}>
            {rooms.length === 0 && <option>Нет помещений по фильтру</option>}
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.building}) · {roomTypeLabel(r.room_type)} · {r.capacity} мест{r.is_blocked ? " · заблокировано" : ""}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Режим</label>
          <select value={view} onChange={(e) => setView(e.target.value)}>
            <option value="week">Неделя</option>
            <option value="day">День</option>
          </select>
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <button onClick={() => setWeekStart(addDays(weekStart, view === "day" ? -1 : -7))}>←</button>
          <button onClick={() => setWeekStart(view === "day" ? new Date(new Date().setHours(0, 0, 0, 0)) : startOfWeek(new Date()))}>Сегодня</button>
          <button onClick={() => setWeekStart(addDays(weekStart, view === "day" ? 1 : 7))}>→</button>
          <span className="muted" style={{ marginLeft: 8 }}>
            {fmtDate(rangeStart)} — {fmtDate(addDays(rangeEnd, -1))}
          </span>
        </div>
      </div>

      {room?.is_blocked && <div className="error">Это помещение временно заблокировано для бронирования.</div>}
      {error && <div className="error">{error}</div>}

      <div className="legend">
        <span><span className="dot" style={{ background: userColor(user.id) }} /> Моё бронирование</span>
        <span><span className="dot" style={{ background: "#94a3b8" }} /> Чужое бронирование</span>
        <span><span className="dot" style={{ background: "#fff", border: "1px solid var(--border)" }} /> Свободно</span>
      </div>

      {/* Сетка календаря. */}
      <div className="calendar">
        <div style={{ display: "flex", minWidth: view === "day" ? 360 : 760 }}>
          {/* Колонка времени. */}
          <div style={{ width: 60, flexShrink: 0 }}>
            <div className="cal-head">&nbsp;</div>
            {Array.from({ length: SLOTS }).map((_, i) => (
              <div key={i} className="cal-time" style={{ height: SLOT_H }}>
                {(DAY_START + i * SLOT) % 60 === 0 ? `${pad(Math.floor((DAY_START + i * SLOT) / 60))}:00` : ""}
              </div>
            ))}
          </div>
          {/* Колонки дней. */}
          {days.map((day, di) => (
            <div key={di} style={{ flex: 1, minWidth: 90, borderLeft: "1px solid var(--border)" }}>
              <div className="cal-head">
                {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"][(day.getDay() + 6) % 7]}<br />
                <span className="muted">{pad(day.getDate())}.{pad(day.getMonth() + 1)}</span>
              </div>
              <div style={{ position: "relative", height: SLOTS * SLOT_H }}>
                {Array.from({ length: SLOTS }).map((_, si) => {
                  const dt = slotDateTime(day, si);
                  const past = dt < new Date();
                  const disabled = room?.is_blocked || past;
                  return (
                    <div key={si}
                         className={`cal-cell cal-slot ${disabled ? "disabled" : ""}`}
                         style={{ height: SLOT_H }}
                         onClick={() => onSlotClick(day, si)} />
                  );
                })}
                {eventsForDay(day).map((b) => (
                  <div key={b.id}
                       className={`cal-event ${b.user_id === user.id ? "mine" : ""}`}
                       style={eventStyle(b)}
                       onClick={() => setSelected(b)}>
                    <div className="ev-title">{b.title}</div>
                    <div>{fmtTime(b.start_time)}–{fmtTime(b.end_time)}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {newSlot && room && (
        <BookingModal
          room={room}
          start={newSlot.start}
          end={newSlot.end}
          onClose={() => setNewSlot(null)}
          onCreated={(res) => {
            setNewSlot(null);
            loadBookings();
            if (res.skipped?.length) setError(`Создано. Пропущено конфликтных дат: ${res.skipped.length}`);
          }}
        />
      )}

      {selected && (
        <BookingDetails
          booking={selected}
          room={room}
          onClose={() => setSelected(null)}
          onChanged={() => { setSelected(null); loadBookings(); }}
        />
      )}
    </div>
  );
}

// Детали бронирования.
function BookingDetails({ booking, room, onClose, onChanged }) {
  const { user } = useAuth();
  const [error, setError] = useState("");
  const isOwner = booking.user_id === user.id;
  const isStaff = user.role === "moderator" || user.role === "admin";

  async function download() {
    const res = await api.get(`/api/bookings/${booking.id}/ics`, { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url; a.download = `booking-${booking.id}.ics`; a.click();
    URL.revokeObjectURL(url);
  }
  async function act(fn) {
    setError("");
    try { await fn(); onChanged(); } catch (e) { setError(errMessage(e)); }
  }

  return (
    <Modal title={booking.title} onClose={onClose}>
      <p className="muted" style={{ marginTop: 0 }}>{room?.name} ({room?.building})</p>
      <p>{fmtDate(booking.start_time)}, {fmtTime(booking.start_time)}–{fmtTime(booking.end_time)}</p>
      <p>Статус: <span className={`badge ${booking.status}`}>{STATUS_LABELS[booking.status]}</span></p>
      {booking.user_name && <p className="muted">Автор: {booking.user_name} ({booking.user_email})</p>}
      {booking.description && <p>{booking.description}</p>}
      {booking.participants?.length > 0 && <p className="muted">Участники: {booking.participants.join(", ")}</p>}
      {error && <div className="error">{error}</div>}
      <div className="modal-actions">
        <button onClick={download}>Экспорт .ics</button>
        {isStaff && booking.status === "pending" && (
          <>
            <button className="primary" onClick={() => act(() => api.post(`/api/bookings/${booking.id}/moderate?approve=true`))}>Подтвердить</button>
            <button className="danger" onClick={() => act(() => api.post(`/api/bookings/${booking.id}/moderate?approve=false`))}>Отклонить</button>
          </>
        )}
        {(isOwner || isStaff) && booking.status !== "cancelled" && (
          <button className="danger" onClick={() => act(() => api.post(`/api/bookings/${booking.id}/cancel`))}>Отменить</button>
        )}
      </div>
    </Modal>
  );
}
