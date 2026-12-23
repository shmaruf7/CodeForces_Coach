import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// During development, /api calls are forwarded to the FastAPI server on port 8000.
// 127.0.0.1 (not "localhost"): on Windows, Node may resolve localhost to IPv6 ::1,
// while uvicorn listens on IPv4 only, and every request then fails with a 500.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
})
