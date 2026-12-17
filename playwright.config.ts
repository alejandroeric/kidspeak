import { defineConfig } from '@playwright/test'

// Recorrido completo en un navegador de verdad. Sin red ni IA: la prueba contesta lo que la app le pide
// a Supabase (ver e2e/supabaseFalso.ts). Corre en notebook y en celular (375 px).
const PUERTO = 5190

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts',
  timeout: 120_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PUERTO}`,
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
    // Sin animaciones: las pruebas no esperan a que terminen.
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'notebook', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'celular', use: { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true } },
  ],
  webServer: {
    // --bypass-lock: puede estar abierto el servidor de desarrollo de siempre (otro puerto, otro Supabase).
    command: `npx vite --port ${PUERTO} --strictPort --bypass-lock`,
    url: `http://localhost:${PUERTO}`,
    reuseExistingServer: !process.env.CI,
    // Un Supabase que no existe: todo lo atiende la prueba.
    env: { BASE: '/', VITE_SUPABASE_URL: 'https://e2e.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'clave-de-prueba' },
  },
})
