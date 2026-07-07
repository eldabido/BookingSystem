import React, { useState } from "react";
import Modal from "./Modal.jsx";
import api, { errMessage, WEEKDAYS } from "../api";
import { toLocalISO, fmtDateTime, addMinutes } from "../dateutils";

// Локальный datetime для input.
function toInput(d) {
  const x = new Date(d);
  const p = (n) => String(n).padStart(2, "0");
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}`;
}

export default function BookingModal({ room, start, end, onClose, onCreated }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [participants, setParticipants] = useState("");
  const [startStr, setStartStr] = useState(toInput(start));
  const [endStr, setEndStr] = useState(toInput(end));
  const [repeat, setRepeat] = useState(false);
  const [weekdays, setWeekdays] = useState([new Date(start).getDay() === 0 ? 6 : new Date(start).getDay() - 1]);
  const [until, setUntil] = useState(toInput(addMinutes(start, 60 * 24 * 28)));
  const [skipConflicts, setSkipConflicts] = useState(true);
  const [error, setError] = useState("");
  const [conflicts, setConflicts] = useState([]);
  const [busy, setBusy] = useState(false);

  function toggleWeekday(i) {
    setWeekdays((w) => (w.includes(i) ? w.filter((x) => x !== i) : [...w, i]));
  }

  async function submit() {
    setError("");
    setConflicts([]);
    setBusy(true);
    const payload = {
      room_id: room.id,
      title,
      description: description || null,
      participants: participants.split(",").map((p) => p.trim()).filter(Boolean),
      start_time: toLocalISO(new Date(startStr)),
      end_time: toLocalISO(new Date(endStr)),
      skip_conflicts: skipConflicts,
    };
    if (repeat) {
      payload.recurrence = { weekdays, until: toLocalISO(new Date(until)) };
    }
    try {
      const { data } = await api.post("/api/bookings", payload);
      if (data.conflicts && data.conflicts.length && data.created.length === 0) {
        setConflicts(data.conflicts);
        setError("Серия пересекается с существующими бронированиями. Включите пропуск конфликтов или измените параметры.");
        return;
      }
      onCreated(data);
    } catch (err) {
      const detail = err?.response?.data?.detail;
      if (detail && detail.conflicts) setConflicts(detail.conflicts);
      setError(errMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={`Бронирование: ${room.name}`} onClose={onClose}>
      <div className="field">
        <label>Тема</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus
               placeholder="Например, планёрка отдела" />
      </div>
      <div className="field">
        <label>Описание</label>
        <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="field">
        <label>Участники (email через запятую)</label>
        <input value={participants} onChange={(e) => setParticipants(e.target.value)} />
      </div>
      <div className="row">
        <div className="field">
          <label>Начало</label>
          <input type="datetime-local" step="1800" value={startStr} onChange={(e) => setStartStr(e.target.value)} />
        </div>
        <div className="field">
          <label>Окончание</label>
          <input type="datetime-local" step="1800" value={endStr} onChange={(e) => setEndStr(e.target.value)} />
        </div>
      </div>

      <div className="field">
        <label className="checkbox-row" style={{ marginBottom: 8 }}>
          <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} />
          Повторять еженедельно
        </label>
        {repeat && (
          <div className="card" style={{ padding: 12 }}>
            <div className="checkbox-row" style={{ marginBottom: 10 }}>
              {WEEKDAYS.map((d, i) => (
                <label key={i}>
                  <input type="checkbox" checked={weekdays.includes(i)} onChange={() => toggleWeekday(i)} />
                  {d}
                </label>
              ))}
            </div>
            <div className="field" style={{ marginBottom: 8 }}>
              <label>Повторять до</label>
              <input type="datetime-local" value={until} onChange={(e) => setUntil(e.target.value)} />
            </div>
            <label className="checkbox-row">
              <input type="checkbox" checked={skipConflicts} onChange={(e) => setSkipConflicts(e.target.checked)} />
              Пропускать конфликтные даты
            </label>
          </div>
        )}
      </div>

      {error && <div className="error">{error}</div>}
      {conflicts.length > 0 && (
        <div className="card" style={{ padding: 12, borderColor: "#f3c6c6" }}>
          <strong>Конфликты:</strong>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
            {conflicts.map((c, i) => (
              <li key={i}>{c.title} — {fmtDateTime(c.start_time)}–{fmtDateTime(c.end_time)}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="modal-actions">
        <button onClick={onClose}>Отмена</button>
        <button className="primary" onClick={submit} disabled={busy || !title}>
          {busy ? "Сохранение..." : "Забронировать"}
        </button>
      </div>
    </Modal>
  );
}
