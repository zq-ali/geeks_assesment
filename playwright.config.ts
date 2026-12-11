import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:8076'

export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL,
    browserName: 'chromium',
  },
  webServer: {
    command: 'python -m uvicorn starter.stream_client:app --host 127.0.0.1 --port 8076',
    url: `${baseURL}/health`,
    env: {
      WIKIPULSE_MODE: 'replay',
      WIKIPULSE_REPLAY_FILE: 'sample_events.jsonl',
      WIKIPULSE_AI_MODEL: '',
      WIKIPULSE_AI_KEY: '',
      WIKIPULSE_AI_BASE_URL: '',
    },
    reuseExistingServer: false,
  },
})
