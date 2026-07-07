import React, { useEffect, useState } from "react";
import api, { errMessage, STATUS_LABELS } from "../api";
import Modal from "../components/Modal.jsx";
import { fmtDate, fmtTime, toLocalISO } from "../dateutils";

function toInput(s) {
  const x = new Date(s);
  const p = (n) => String(n).padStart(2, "0");
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}`;
}

export default function MyBookings() {
  const [items, setItems] = useState([]);
  const [edit, setEdit] = useState(null);
  const [error, setError] = useState("");

  async function load() {
    const { data } = await api.get("/api/bookings/mine");
    setItems(data);
  }
  useEffect(() => { load(); }, []);

  async function cancel(b) {
    setError("");
    try { await api.post(`/api/bookings/${b.id}/cancel`); load(); }
    catch (e) { setError(errMessage(e)); }
  }
  async function download(b) {
    const res = await api.get(`/api/bookings/${b.id}/ics`, { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url; a.download = `booking-${b.id}.ics`; a.click();
    URL.revokeObjectURL(url);
  }

  const now = new Date();
  const active = items.filter((b) => new Date(b.end_time) >= now && b.status !== "cancelled");
  const past = items.filter((b) => new Date(b.end_time) < now || b.status === "cancelled");

  return (
    <div>
      <div className="page-head"><h1>Мои бронирования</h1></div>
      {error && <div className="error">{error}</div>}

      <h2>Активные</h2>
      <BookingTable items={active} onEdit={setEdit} onCancel={cancel} onDownload={download} editable />
      <h2 style={{ marginTop: 28 }}>Прошедшие и отменённые</h2>
      <BookingTable items={past} onDownload={download} />

      {edit && <EditModal booking={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </div>
  );
}

function BookingTable({ items, onEdit, onCancel, onDownload, editable }) {
  if (items.length === 0) return <p className="muted">Нет записей.</p>;
  return (
    <div className="card" style={{ padding: 0 }}>
      <table>
        <thead>
          <tr><th>Тема</th><th>Дата</th><th>Время</th><th>Статус</th><th></th></tr>
        </thead>
        <tbody>
          {items.map((b) => (
            <tr key={b.id}>
              <td>{b.title}</td>
              <td>{fmtDate(b.start_time)}</td>
              <td>{fmtTime(b.start_time)}–{fmtTime(b.end_time)}</td>
              <td><span className={`badge ${b.status}`}>{STATUS_LABELS[b.status]}</span></td>
              <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                <button className="small" onClick={() => onDownload(b)}>.ics</button>{" "}
                {editable && <button className="small" onClick={() => onEdit(b)}>Изменить</button>}{" "}
                {editable && <button className="small danger" onClick={() => onCancel(b)}>Отменить</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EditModal({ booking, onClose, onSaved }) {
  const [title, setTitle] = useState(booking.title);
  const [description, setDescription] = useState(booking.description || "");
  const [startStr, setStartStr] = useState(toInput(booking.start_time));
  const [endStr, setEndStr] = useState(toInput(booking.end_time));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    setError(""); setBusy(true);
    try {
      await api.patch(`/api/bookings/${booking.id}`, {
        title,
        description: description || null,
        start_time: toLocalISO(new Date(startStr)),
        end_time: toLocalISO(new Date(endStr)),
        version: booking.version,
      });
      onSaved();
    } catch (e) { setError(errMessage(e)); } finally { setBusy(false); }
  }

  return (
    <Modal title="Изменить бронирование" onClose={onClose}>
      <div className="field"><label>Тема</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} /></div>
      <div className="field"><label>Описание</label>
        <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} /></div>
      <div className="row">
        <div className="field"><label>Начало</label>
          <input type="datetime-local" step="1800" value={startStr} onChange={(e) => setStartStr(e.target.value)} /></div>
        <div className="field"><label>Окончание</label>
          <input type="datetime-local" step="1800" value={endStr} onChange={(e) => setEndStr(e.target.value)} /></div>
      </div>
      {error && <div className="error">{error}</div>}
      <div className="modal-actions">
        <button onClick={onClose}>Отмена</button>
        <button className="primary" onClick={save} disabled={busy}>Сохранить</button>
      </div>
    </Modal>
  );
}
