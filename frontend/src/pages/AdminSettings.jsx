import React, { useEffect, useState } from "react";
import api, { errMessage } from "../api";

export default function AdminSettings() {
  const [s, setS] = useState(null);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => { api.get("/api/settings").then((r) => setS(r.data)); }, []);
  if (!s) return <div>Загрузка…</div>;

  async function save() {
    setMsg(""); setError("");
    try {
      await api.patch("/api/settings", {
        min_slot_minutes: Number(s.min_slot_minutes),
        max_booking_hours: Number(s.max_booking_hours),
        cancel_lock_minutes: Number(s.cancel_lock_minutes),
        reminder_minutes: Number(s.reminder_minutes),
        moderation_enabled: s.moderation_enabled,
      });
      setMsg("Настройки сохранены");
    } catch (e) { setError(errMessage(e)); }
  }

  const num = (key, label, hint) => (
    <div className="field">
      <label>{label}</label>
      <input type="number" min="0" value={s[key]} onChange={(e) => setS({ ...s, [key]: e.target.value })} />
      {hint && <small className="muted">{hint}</small>}
    </div>
  );

  return (
    <div>
      <div className="page-head"><h1>Настройки системы</h1></div>
      <div className="card" style={{ maxWidth: 520 }}>
        <div className="row">
          {num("min_slot_minutes", "Минимальный интервал, мин")}
          {num("max_booking_hours", "Макс. длительность, ч")}
        </div>
        <div className="row">
          {num("cancel_lock_minutes", "Запрет отмены/правки за, мин")}
          {num("reminder_minutes", "Напоминание за, мин")}
        </div>
        <label className="checkbox-row" style={{ marginTop: 8 }}>
          <input type="checkbox" checked={s.moderation_enabled}
                 onChange={(e) => setS({ ...s, moderation_enabled: e.target.checked })} />
          Режим подтверждения бронирований модератором
        </label>
        {msg && <div className="success">{msg}</div>}
        {error && <div className="error">{error}</div>}
        <button className="primary" onClick={save} style={{ marginTop: 12 }}>Сохранить</button>
      </div>
    </div>
  );
}
