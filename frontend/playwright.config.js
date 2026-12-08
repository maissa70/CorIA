import { defineConfig, devices } from '@playwright/test'

// Lance un backend dédié (port 8001, base SQLite jetable, LLM simulé) et le front compilé (vite preview).
const BACKEND = '..\\backend\\.venv\\Scripts\\python.exe'
export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:4174', locale: 'fr-FR', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `${BACKEND} -c "import pathlib;[p.unlink() for p in pathlib.Path('.').glob('e2e_pw.db')]" && ${BACKEND} -m uvicorn app.main:app --port 8001`,
      cwd: '../backend',
      url: 'http://127.0.0.1:8001/api/health',
      env: { CORIA_FAKE_LLM: '1', CORIA_RATE_LIMIT_ENABLED: '0', CORIA_DATABASE_URL: 'sqlite:///e2e_pw.db', CORIA_STORAGE_DIR: 'storage_e2e', PYTHONUTF8: '1' },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: 'npx vite build && npx vite preview --host 127.0.0.1 --port 4174 --strictPort',
      url: 'http://127.0.0.1:4174',
      env: { CORIA_API: 'http://127.0.0.1:8001' },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
})
