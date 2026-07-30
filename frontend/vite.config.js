import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/login': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/ask_chatbot': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/ask_chatbot_incognito': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/models': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/chat_history': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/chat_windows': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/chat_window': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/upload': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})