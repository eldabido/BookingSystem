import React, { useState } from "react";
import api, { errMessage, ROOM_TYPES, EQUIPMENT, roomTypeLabel, equipmentLabel } from "../api";
import { toLocalISO, addMinutes } from "../dateutils";

function toInput(d) {
  const p = (n) => String(n).padStart(2, "0");
  const x = new Date(d);
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}`;
}

export default function FindRoom() {
  const now = new Date();
  now.setMinutes(now.getMinutes() < 30 ? 30 : 0, 0, 0);
  if (now.getMinutes() === 0) now.setHours(now.getHours() + 1);
  const [start, setStart] = useState(toInput(now));
  const [end, setEnd] = useState(toInput(addMinutes(now, 60)));
  const [type, setType] = useState("");
  const [minCap, setMinCap] = useState("");
  const [equipment, setEquipment] = useState([]);
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function toggleEq(v) {
    setEquipment((e) => (e.includes(v) ? e.filter((x) => x !== v) : [...e, v]));
  }

  async function search() {
    setError(""); setBusy(true);
    try {
      const { data } = await api.post("/api/search/free-rooms", {
        start_time: toLocalISO(new Date(start)),
        end_time: toLocalISO(new Date(end)),
        room_type: type || null,
        min_capacity: minCap ? Number(minCap) : null,
        equipment: equipment.length ? equipment : null,
      });
      setResults(data);
    } catch (e) { setError(errMessage(e)); } finally { setBusy(false); }
  }

  return (
    <div>
      <div className="page-head"><h1>Поиск свободного помещения</h1></div>
      <div className="card">
        <div className="row">
          <div className="field"><label>С</label>
            <input type="datetime-local" step="1800" value={start} onChange={(e) => setStart(e.target.value)} /></div>
          <div className="field"><label>По</label>
            <input type="datetime-local" step="1800" value={end} onChange={(e) => setEnd(e.target.value)} /></div>
        </div>
        <div className="row">
          <div className="field"><label>Тип помещения</label>
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">Любой</option>
              {ROOM_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div className="field"><label>Вместимость от</label>
            <input type="number" min="0" value={minCap} onChange={(e) => setMinCap(e.target.value)} /></div>
        </div>
        <div className="field">
          <label>Оборудование</label>
          <div className="checkbox-row">
            {EQUIPMENT.map((eq) => (
              <label key={eq.value}>
                <input type="checkbox" checked={equipment.includes(eq.value)} onChange={() => toggleEq(eq.value)} />
                {eq.label}
              </label>
            ))}
          </div>
        </div>
        {error && <div className="error">{error}</div>}
        <button className="primary" onClick={search} disabled={busy}>{busy ? "Поиск…" : "Найти"}</button>
      </div>

      {results && (
        <div style={{ marginTop: 20 }}>
          <h2>Найдено: {results.length}</h2>
          {results.length === 0 && <p className="muted">Свободных помещений по заданным параметрам нет.</p>}
          {results.length > 0 && (
            <div className="card" style={{ padding: 0 }}>
              <table>
                <thead><tr><th>Помещение</th><th>Корпус</th><th>Тип</th><th>Мест</th><th>Оборудование</th></tr></thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r.id}>
                      <td>{r.name}</td><td>{r.building}</td><td>{roomTypeLabel(r.room_type)}</td>
                      <td>{r.capacity}</td>
                      <td className="muted">{(r.equipment || []).map(equipmentLabel).join(", ") || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
