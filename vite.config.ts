import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  publicDir: false,
  build: {
    lib: {
      entry: 'src/index.ts',
      formats: ['es', 'cjs'],
      name: 'Paeji',
      fileName: (format) => `paeji.${format === 'es' ? 'js' : 'cjs'}`,
    },
    rollupOptions: {
      external: ['gsap', 'react', 'react/jsx-runtime'],
    },
  },
})
