import React, { useEffect, useState } from "react";
import api, { errMessage, ROOM_TYPES, EQUIPMENT, roomTypeLabel, equipmentLabel } from "../api";
import Modal from "../components/Modal.jsx";

const empty = { name: "", building: "", room_type: "meeting", capacity: 0, equipment: [], note: "", is_blocked: false };

export default function AdminRooms() {
  const [rooms, setRooms] = useState([]);
  const [edit, setEdit] = useState(null);
  const [error, setError] = useState("");

  async function load() {
    const { data } = await api.get("/api/rooms?include_blocked=true");
    setRooms(data);
  }
  useEffect(() => { load(); }, []);

  async function remove(r) {
    if (!confirm(`Удалить «${r.name}»? Все бронирования помещения также будут удалены.`)) return;
    setError("");
    try { await api.delete(`/api/rooms/${r.id}`); load(); }
    catch (e) { setError(errMessage(e)); }
  }

  return (
    <div>
      <div className="page-head">
        <h1>Помещения</h1>
        <button className="primary" onClick={() => setEdit({ ...empty })}>+ Добавить</button>
      </div>
      {error && <div className="error">{error}</div>}
      <div className="card" style={{ padding: 0 }}>
        <table>
          <thead><tr><th>Название</th><th>Корпус</th><th>Тип</th><th>Мест</th><th>Оборудование</th><th>Статус</th><th></th></tr></thead>
          <tbody>
            {rooms.map((r) => (
              <tr key={r.id}>
                <td>{r.name}</td><td>{r.building}</td><td>{roomTypeLabel(r.room_type)}</td><td>{r.capacity}</td>
                <td className="muted">{(r.equipment || []).map(equipmentLabel).join(", ") || "—"}</td>
                <td>{r.is_blocked ? <span className="badge rejected">Заблокировано</span> : <span className="badge confirmed">Активно</span>}</td>
                <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                  <button className="small" onClick={() => setEdit({ ...r })}>Изменить</button>{" "}
                  <button className="small danger" onClick={() => remove(r)}>Удалить</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && <RoomModal room={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </div>
  );
}

function RoomModal({ room, onClose, onSaved }) {
  const [f, setF] = useState(room);
  const [error, setError] = useState("");
  const isNew = !room.id;

  function toggleEq(v) {
    setF((s) => ({ ...s, equipment: s.equipment.includes(v) ? s.equipment.filter((x) => x !== v) : [...s.equipment, v] }));
  }
  async function save() {
    setError("");
    const body = {
      name: f.name, building: f.building, room_type: f.room_type,
      capacity: Number(f.capacity), equipment: f.equipment, note: f.note || null, is_blocked: f.is_blocked,
    };
    try {
      if (isNew) await api.post("/api/rooms", body);
      else await api.patch(`/api/rooms/${room.id}`, body);
      onSaved();
    } catch (e) { setError(errMessage(e)); }
  }

  return (
    <Modal title={isNew ? "Новое помещение" : "Изменить помещение"} onClose={onClose}>
      <div className="field"><label>Название</label>
        <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Переговорная 305" /></div>
      <div className="row">
        <div className="field"><label>Корпус</label>
          <input value={f.building} onChange={(e) => setF({ ...f, building: e.target.value })} placeholder="R" /></div>
        <div className="field"><label>Тип</label>
          <select value={f.room_type} onChange={(e) => setF({ ...f, room_type: e.target.value })}>
            {ROOM_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div className="field"><label>Вместимость</label>
          <input type="number" min="0" value={f.capacity} onChange={(e) => setF({ ...f, capacity: e.target.value })} /></div>
      </div>
      <div className="field">
        <label>Оборудование</label>
        <div className="checkbox-row">
          {EQUIPMENT.map((eq) => (
            <label key={eq.value}>
              <input type="checkbox" checked={f.equipment.includes(eq.value)} onChange={() => toggleEq(eq.value)} />
              {eq.label}
            </label>
          ))}
        </div>
      </div>
      <div className="field"><label>Примечание</label>
        <textarea rows={2} value={f.note || ""} onChange={(e) => setF({ ...f, note: e.target.value })} /></div>
      <label className="checkbox-row">
        <input type="checkbox" checked={f.is_blocked} onChange={(e) => setF({ ...f, is_blocked: e.target.checked })} />
        Временно заблокировать для бронирования
      </label>
      {error && <div className="error">{error}</div>}
      <div className="modal-actions">
        <button onClick={onClose}>Отмена</button>
        <button className="primary" onClick={save} disabled={!f.name || !f.building}>Сохранить</button>
      </div>
    </Modal>
  );
}
