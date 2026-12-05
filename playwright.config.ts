import { defineConfig, devices } from "@playwright/test";

// End-to-end tests of the web app in WebKit, the engine the macOS app uses. The Tauri side is
// replaced by e2e/tauri-mock.ts, so these do not exercise the Rust code or the real file system.
const PORT = 4179; // not the dev server's port, which may be in use

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.e2e.ts", // vitest only picks up *.test.* files
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "webkit", use: { ...devices["Desktop Safari"], viewport: { width: 1100, height: 760 } } }],
  webServer: {
    command: `npx vite build --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
