// Утилиты дат. Работаем с локальным временем.

export function pad(n) {
  return String(n).padStart(2, "0");
}

// Преобразует Date -> строку ISO для отправки на бэкенд.
export function toLocalISO(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}:00`;
}

// Понедельник недели, содержащей дату d.
export function startOfWeek(d) {
  const date = new Date(d);
  const day = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - day);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function addMinutes(d, n) {
  return new Date(new Date(d).getTime() + n * 60000);
}

export function fmtDate(d) {
  const x = new Date(d);
  return `${pad(x.getDate())}.${pad(x.getMonth() + 1)}.${x.getFullYear()}`;
}

export function fmtTime(d) {
  const x = new Date(d);
  return `${pad(x.getHours())}:${pad(x.getMinutes())}`;
}

export function fmtDateTime(d) {
  return `${fmtDate(d)} ${fmtTime(d)}`;
}

// Цвет события по id пользователя.
const PALETTE = [
  "#4f46e5", "#0891b2", "#16a34a", "#d97706", "#db2777",
  "#7c3aed", "#0d9488", "#ca8a04", "#dc2626", "#2563eb",
];
export function userColor(userId) {
  if (userId == null) return "#64748b";
  return PALETTE[userId % PALETTE.length];
}
