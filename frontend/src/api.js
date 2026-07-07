import axios from "axios";

const baseURL = import.meta.env.VITE_API_BASE || "";

const api = axios.create({ baseURL });

// JWT в каждый запрос.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// При 401 — разлогиниваем.
api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response && err.response.status === 401) {
      localStorage.removeItem("token");
      if (!location.pathname.startsWith("/login")) location.href = "/login";
    }
    return Promise.reject(err);
  }
);

// Cообщение об ошибке от FastAPI.
export function errMessage(err) {
  const d = err?.response?.data?.detail;
  if (!d) return "Произошла ошибка";
  if (typeof d === "string") return d;
  if (d.message) return d.message;
  if (Array.isArray(d)) return d.map((e) => e.msg).join(", ");
  return JSON.stringify(d);
}

export default api;

// Списки.
export const ROOM_TYPES = [
  { value: "meeting", label: "Переговорная" },
  { value: "lecture", label: "Лекционная аудитория" },
  { value: "lab", label: "Лаборатория" },
  { value: "conference", label: "Конференц-зал" },
];

export const EQUIPMENT = [
  { value: "projector", label: "Проектор" },
  { value: "tv", label: "Телевизор" },
  { value: "board", label: "Доска" },
  { value: "conference_call", label: "Конференц-связь" },
  { value: "computer", label: "Компьютер" },
];

export const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

export const STATUS_LABELS = {
  confirmed: "Подтверждено",
  pending: "Ожидает",
  rejected: "Отклонено",
  cancelled: "Отменено",
};

export function roomTypeLabel(v) {
  return ROOM_TYPES.find((t) => t.value === v)?.label || v;
}
export function equipmentLabel(v) {
  return EQUIPMENT.find((e) => e.value === v)?.label || v;
}
