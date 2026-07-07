import React, { useEffect, useState } from "react";
import api, { errMessage } from "../api";
import Modal from "../components/Modal.jsx";

const ROLES = [
  { value: "user", label: "Пользователь" },
  { value: "moderator", label: "Модератор" },
  { value: "admin", label: "Администратор" },
];
const roleLabel = (r) => ROLES.find((x) => x.value === r)?.label || r;

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [edit, setEdit] = useState(null);
  const [error, setError] = useState("");

  async function load() {
    const { data } = await api.get("/api/users");
    setUsers(data);
  }
  useEffect(() => { load(); }, []);

  async function remove(u) {
    if (!confirm(`Удалить пользователя ${u.email}?`)) return;
    setError("");
    try { await api.delete(`/api/users/${u.id}`); load(); }
    catch (e) { setError(errMessage(e)); }
  }

  return (
    <div>
      <div className="page-head">
        <h1>Пользователи</h1>
        <button className="primary" onClick={() => setEdit({ isNew: true, email: "", full_name: "", password: "", role: "user", buildings: [] })}>+ Добавить</button>
      </div>
      {error && <div className="error">{error}</div>}
      <div className="card" style={{ padding: 0 }}>
        <table>
          <thead><tr><th>Имя</th><th>Email</th><th>Роль</th><th>Корпуса</th><th>Статус</th><th></th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.full_name}</td><td>{u.email}</td><td>{roleLabel(u.role)}</td>
                <td className="muted">{u.buildings.join(", ") || "—"}</td>
                <td>{u.is_active ? <span className="badge confirmed">Активен</span> : <span className="badge rejected">Отключён</span>}</td>
                <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                  <button className="small" onClick={() => setEdit({ ...u, password: "" })}>Изменить</button>{" "}
                  <button className="small danger" onClick={() => remove(u)}>Удалить</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && <UserModal data={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </div>
  );
}

function UserModal({ data, onClose, onSaved }) {
  const [f, setF] = useState({ ...data, buildingsStr: (data.buildings || []).join(", ") });
  const [error, setError] = useState("");
  const isNew = f.isNew;

  async function save() {
    setError("");
    const buildings = f.buildingsStr.split(",").map((s) => s.trim()).filter(Boolean);
    try {
      if (isNew) {
        await api.post("/api/users", {
          email: f.email, full_name: f.full_name, password: f.password, role: f.role, buildings,
        });
      } else {
        const body = { full_name: f.full_name, role: f.role, is_active: f.is_active, buildings };
        if (f.password) body.password = f.password;
        await api.patch(`/api/users/${f.id}`, body);
      }
      onSaved();
    } catch (e) { setError(errMessage(e)); }
  }

  return (
    <Modal title={isNew ? "Новый пользователь" : "Изменить пользователя"} onClose={onClose}>
      <div className="field"><label>Email</label>
        <input type="email" value={f.email} disabled={!isNew}
               onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
      <div className="field"><label>Имя</label>
        <input value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></div>
      <div className="row">
        <div className="field"><label>Роль</label>
          <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </div>
        {!isNew && (
          <div className="field"><label>Статус</label>
            <select value={f.is_active ? "1" : "0"} onChange={(e) => setF({ ...f, is_active: e.target.value === "1" })}>
              <option value="1">Активен</option>
              <option value="0">Отключён</option>
            </select>
          </div>
        )}
      </div>
      {f.role === "moderator" && (
        <div className="field"><label>Корпуса модератора (через запятую)</label>
          <input value={f.buildingsStr} onChange={(e) => setF({ ...f, buildingsStr: e.target.value })} placeholder="R, S" /></div>
      )}
      <div className="field"><label>{isNew ? "Пароль" : "Новый пароль (если менять)"}</label>
        <input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
      {error && <div className="error">{error}</div>}
      <div className="modal-actions">
        <button onClick={onClose}>Отмена</button>
        <button className="primary" onClick={save} disabled={isNew && (!f.email || !f.full_name || !f.password)}>Сохранить</button>
      </div>
    </Modal>
  );
}
