import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react()],
    server: {
      host: '0.0.0.0',
      allowedHosts: ['utiplay.test'],
      port: 5174,
      strictPort: true,
      proxy: {
        '/api': {
          target: env.VITE_UTICLASS_URL || 'http://uticlass.test',
          changeOrigin: true,
        },
      },
    },
  }
})
