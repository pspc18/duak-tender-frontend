import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backendTarget = env.VITE_BACKEND_TARGET || 'http://127.0.0.1:4000'
  const wsTarget = backendTarget.replace(/^http/, 'ws')

  const proxyConfig = {
    '/api': {
      target: backendTarget,
      changeOrigin: true,
      secure: false,
    },
    '/uploads': {
      target: backendTarget,
      changeOrigin: true,
      secure: false,
    },
    '/ws': {
      target: wsTarget,
      ws: true,
      changeOrigin: true,
      secure: false,
    },
  }

  return {
    plugins: [react()],
    server: {
      host: '127.0.0.1',
      port: 5174,
      strictPort: true,
      allowedHosts: ['tender.duak.in', 'crm.duak.in', 'localhost', '127.0.0.1'],
      proxy: proxyConfig,
    },
    preview: {
      host: '127.0.0.1',
      port: 5174,
      strictPort: true,
      allowedHosts: ['tender.duak.in', 'crm.duak.in', 'localhost', '127.0.0.1'],
      proxy: proxyConfig,
    },
  }
})
