import React, { useState } from "react";
import api, { errMessage, roomTypeLabel } from "../api";
import { toLocalISO } from "../dateutils";

function monthAgo() {
  const d = new Date(); d.setMonth(d.getMonth() - 1); d.setHours(0, 0, 0, 0); return d;
}
function toInput(d) {
  const p = (n) => String(n).padStart(2, "0");
  const x = new Date(d);
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}`;
}

export default function Reports() {
  const [start, setStart] = useState(toInput(monthAgo()));
  const [end, setEnd] = useState(toInput(new Date()));
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    try {
      const params = new URLSearchParams({ start: toLocalISO(new Date(start)), end: toLocalISO(new Date(end)) });
      const { data } = await api.get("/api/reports/usage?" + params.toString());
      setRows(data);
    } catch (e) { setError(errMessage(e)); }
  }

  async function exportFile(fmt) {
    const params = new URLSearchParams({ start: toLocalISO(new Date(start)), end: toLocalISO(new Date(end)), fmt });
    const res = await api.get("/api/reports/usage/export?" + params.toString(), { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url; a.download = `usage.${fmt}`; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="page-head"><h1>Отчёты по загрузке</h1></div>
      <div className="toolbar">
        <div className="field"><label>С</label>
          <input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></div>
        <div className="field"><label>По</label>
          <input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} /></div>
        <button className="primary" onClick={load}>Построить</button>
        {rows && <button onClick={() => exportFile("xlsx")}>Excel</button>}
        {rows && <button onClick={() => exportFile("csv")}>CSV</button>}
      </div>
      {error && <div className="error">{error}</div>}
      {rows && (
        <div className="card" style={{ padding: 0 }}>
          <table>
            <thead><tr><th>Помещение</th><th>Корпус</th><th>Тип</th><th>Броней</th><th>Загрузка</th><th>Ср. длит., мин</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.room_id}>
                  <td>{r.room_name}</td><td>{r.building}</td><td>{roomTypeLabel(r.room_type)}</td>
                  <td>{r.bookings_count}</td><td>{r.load_percent}%</td><td>{r.avg_duration_minutes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
