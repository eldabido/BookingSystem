import React, { useEffect, useState } from "react";
import api, { errMessage } from "../api";
import { fmtDate, fmtTime } from "../dateutils";

export default function Pending() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");

  async function load() {
    try { const { data } = await api.get("/api/bookings/pending"); setItems(data); }
    catch (e) { setError(errMessage(e)); }
  }
  useEffect(() => { load(); }, []);

  async function moderate(b, approve) {
    setError("");
    try { await api.post(`/api/bookings/${b.id}/moderate?approve=${approve}`); load(); }
    catch (e) { setError(errMessage(e)); }
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Модерация заявок</h1>
          <p className="muted" style={{ margin: 0 }}>Бронирования, ожидающие подтверждения в ваших корпусах</p>
        </div>
      </div>
      {error && <div className="error">{error}</div>}
      {items.length === 0 ? <p className="muted">Заявок нет.</p> : (
        <div className="card" style={{ padding: 0 }}>
          <table>
            <thead><tr><th>Тема</th><th>Автор</th><th>Дата</th><th>Время</th><th></th></tr></thead>
            <tbody>
              {items.map((b) => (
                <tr key={b.id}>
                  <td>{b.title}</td>
                  <td className="muted">{b.user_name || "—"}</td>
                  <td>{fmtDate(b.start_time)}</td>
                  <td>{fmtTime(b.start_time)}–{fmtTime(b.end_time)}</td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    <button className="small primary" onClick={() => moderate(b, true)}>Подтвердить</button>{" "}
                    <button className="small danger" onClick={() => moderate(b, false)}>Отклонить</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
