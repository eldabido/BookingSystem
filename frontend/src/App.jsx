import React from "react";
import { Routes, Route, Navigate, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "./auth.jsx";

import Login from "./pages/Login.jsx";
import CalendarPage from "./pages/CalendarPage.jsx";
import MyBookings from "./pages/MyBookings.jsx";
import FindRoom from "./pages/FindRoom.jsx";
import Pending from "./pages/Pending.jsx";
import NotificationsPage from "./pages/NotificationsPage.jsx";
import AdminRooms from "./pages/AdminRooms.jsx";
import AdminUsers from "./pages/AdminUsers.jsx";
import AdminSettings from "./pages/AdminSettings.jsx";
import Reports from "./pages/Reports.jsx";

function Sidebar() {
  const { user, logout } = useAuth();
  const isStaff = user.role === "moderator" || user.role === "admin";
  const isAdmin = user.role === "admin";
  const roleLabel = { user: "Пользователь", moderator: "Модератор", admin: "Администратор" }[user.role];
  return (
    <aside className="sidebar">
      <div className="brand">
        Бронирование
        <small>помещений кампуса</small>
      </div>
      <NavLink to="/" end className="nav-link">Календарь</NavLink>
      <NavLink to="/find" className="nav-link">Поиск свободных</NavLink>
      <NavLink to="/my" className="nav-link">Мои бронирования</NavLink>
      {isStaff && <NavLink to="/pending" className="nav-link">Модерация</NavLink>}
      {isAdmin && <NavLink to="/admin/rooms" className="nav-link">Помещения</NavLink>}
      {isAdmin && <NavLink to="/admin/users" className="nav-link">Пользователи</NavLink>}
      {isAdmin && <NavLink to="/admin/reports" className="nav-link">Отчёты</NavLink>}
      {isAdmin && <NavLink to="/admin/settings" className="nav-link">Настройки системы</NavLink>}
      <NavLink to="/notifications" className="nav-link">Уведомления</NavLink>
      <div className="nav-spacer" />
      <div className="user-box">
        {user.full_name}<br />
        <span className="muted">{roleLabel}</span>
      </div>
      <button className="small" onClick={logout}>Выйти</button>
    </aside>
  );
}

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div style={{ padding: 40 }}>Загрузка…</div>;
  if (!user) return <Navigate to="/login" state={{ from: loc }} replace />;
  return children;
}

function RequireRole({ roles, children }) {
  const { user } = useAuth();
  if (!roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function Layout({ children }) {
  return (
    <div className="app">
      <Sidebar />
      <main className="content">{children}</main>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/*"
        element={
          <RequireAuth>
            <Layout>
              <Routes>
                <Route path="/" element={<CalendarPage />} />
                <Route path="/find" element={<FindRoom />} />
                <Route path="/my" element={<MyBookings />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route
                  path="/pending"
                  element={<RequireRole roles={["moderator", "admin"]}><Pending /></RequireRole>}
                />
                <Route path="/admin/rooms" element={<RequireRole roles={["admin"]}><AdminRooms /></RequireRole>} />
                <Route path="/admin/users" element={<RequireRole roles={["admin"]}><AdminUsers /></RequireRole>} />
                <Route path="/admin/reports" element={<RequireRole roles={["admin"]}><Reports /></RequireRole>} />
                <Route path="/admin/settings" element={<RequireRole roles={["admin"]}><AdminSettings /></RequireRole>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Layout>
          </RequireAuth>
        }
      />
    </Routes>
  );
}
