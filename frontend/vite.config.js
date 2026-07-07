import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Прокси на бэкенд, чтобы запросы /api и /ws шли на localhost:8000.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": { target: "http://localhost:8000", changeOrigin: true },
      "/ws": { target: "ws://localhost:8000", ws: true },
    },
  },
});
