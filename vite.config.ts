import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { utiplayPwa } from './build/pwa'

const LOOPBACK_API_URL = /^https?:\/\/(localhost|127(?:\.\d+){3}|\[::1\])(?::\d+)?(?:\/|$)/i

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  if (mode === 'production') {
    const apiUrl = env.VITE_PLAY_API_BASE_URL
    if (!apiUrl) {
      throw new Error(
        'VITE_PLAY_API_BASE_URL wajib diisi untuk build produksi. Isi .env.production atau environment Vercel (Production/Preview).',
      )
    }
    if (!apiUrl.startsWith('https://') || LOOPBACK_API_URL.test(apiUrl)) {
      throw new Error(
        `VITE_PLAY_API_BASE_URL tidak valid untuk produksi: "${apiUrl}". Gunakan https://api-utiplay.utiverse.app.`,
      )
    }
    console.log(`[vite] VITE_PLAY_API_BASE_URL = ${apiUrl}`)
  }

  return {
    plugins: [react(), utiplayPwa()],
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
