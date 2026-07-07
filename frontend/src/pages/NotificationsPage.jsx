import React, { useEffect, useState } from "react";
import api, { errMessage } from "../api";

export default function NotificationsPage() {
  const [s, setS] = useState({ notify_email: true, notify_telegram: false, telegram_chat_id: "" });
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/api/users/me/notifications").then((r) => setS({
      notify_email: r.data.notify_email,
      notify_telegram: r.data.notify_telegram,
      telegram_chat_id: r.data.telegram_chat_id || "",
    }));
  }, []);

  async function save() {
    setMsg(""); setError("");
    try {
      await api.put("/api/users/me/notifications", {
        notify_email: s.notify_email,
        notify_telegram: s.notify_telegram,
        telegram_chat_id: s.telegram_chat_id || null,
      });
      setMsg("Настройки сохранены");
    } catch (e) { setError(errMessage(e)); }
  }

  return (
    <div>
      <div className="page-head"><h1>Уведомления</h1></div>
      <div className="card" style={{ maxWidth: 460 }}>
        <label className="checkbox-row" style={{ marginBottom: 12 }}>
          <input type="checkbox" checked={s.notify_email} onChange={(e) => setS({ ...s, notify_email: e.target.checked })} />
          Получать уведомления на email
        </label>
        <label className="checkbox-row" style={{ marginBottom: 12 }}>
          <input type="checkbox" checked={s.notify_telegram} onChange={(e) => setS({ ...s, notify_telegram: e.target.checked })} />
          Получать уведомления в Telegram
        </label>
        <div className="field">
          <label>Telegram chat ID</label>
          <input value={s.telegram_chat_id} onChange={(e) => setS({ ...s, telegram_chat_id: e.target.value })}
                 placeholder="Узнать у бота @userinfobot" />
        </div>
        {msg && <div className="success">{msg}</div>}
        {error && <div className="error">{error}</div>}
        <button className="primary" onClick={save}>Сохранить</button>
      </div>
    </div>
  );
}
