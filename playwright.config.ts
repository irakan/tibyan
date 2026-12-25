// End-to-end tests and performance budgets, against the fixture build served like production (tests/serve.ts).
// One worker, so the measurements are not disturbed by parallel tests. WebKit runs when a launcher is given:
// PW_WEBKIT_EXECUTABLE=/path/to/MiniBrowser (needed on Linux hosts without WebKit's system libraries).
// PW_BUILT=1 serves the fixture build already in build-test/ instead of building it again.
import { defineConfig, devices } from '@playwright/test';

const webkit = process.env.PW_WEBKIT_EXECUTABLE;
const port = 4174;

export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  fullyParallel: false,
  forbidOnly: true,
  timeout: 60_000,
  reporter: [['list']],
  // the first-open screens seen, so home is home (welcome.spec.ts starts without it)
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure', storageState: 'tests/e2e/welcomed.json' },
  webServer: {
    command: `${process.env.PW_BUILT ? '' : 'TIBYAN_FIXTURES=1 nice -n 19 vite build && '}node tests/serve.ts ${port} build-test`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    timeout: 600_000,
    stdout: 'ignore',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Pixel 7'] } },
    ...(webkit ? [{ name: 'webkit', use: { ...devices['iPhone 15'], launchOptions: { executablePath: webkit } } }] : []),
  ],
});
