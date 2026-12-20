import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    ...(process.env.VITE_LOCAL_HTTPS === 'true' ? [basicSsl()] : []),
  ],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
})
