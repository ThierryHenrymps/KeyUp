import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Em desenvolvimento, /api vai para o backend Spring Boot pela mesma origem do Vite.
    proxy: {
      '/api': {
        target: process.env.KEYUP_API_PROXY ?? 'http://localhost:8080',
        configure: (proxy) => {
          // Pelo proxy a chamada é de mesma origem: sem o header Origin, o backend não aplica
          // a regra de CORS e o app funciona em qualquer porta que o Vite escolher.
          proxy.on('proxyReq', (req) => req.removeHeader('origin'))
        },
      },
    },
  },
})
