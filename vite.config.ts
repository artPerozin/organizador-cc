/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

// GitHub Pages não deixa definir cabeçalhos: a CSP vai em <meta>. Só no build — o dev server do Vite injeta script inline.
// style 'unsafe-inline': o SweetAlert2 injeta <style>. Fontes do Google; dados no Supabase (https e wss).
const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com", "img-src 'self' data:", "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
  "object-src 'none'", "base-uri 'none'", "form-action 'self'",
].join('; ')

export default defineConfig({
  base: './', // funciona em subcaminho (GitHub Pages); o roteador é HashRouter
  plugins: [react(), {
    name: 'csp', apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
  }],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { environment: 'jsdom', globals: true, setupFiles: ['./src/test/setup.ts'], css: false, include: ['src/**/*.test.{ts,tsx}'] }, // só src/: worktrees de agentes em .claude/ ficam fora,
})
