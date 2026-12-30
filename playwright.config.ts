import { defineConfig } from "@playwright/test"

const PORT = 4173
const onGitHub = Boolean(process.env.CI)
const options = "--mode test --outDir dist-test"

/** Opens the finished page in a real browser, once as a laptop and once as a phone. */
export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  // the 3D book needs the graphics chip, and more browsers at once would only slow each other down
  workers: onGitHub ? 1 : 2,
  retries: onGitHub ? 1 : 0,
  reporter: onGitHub ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    // the Chrome that is already on this computer. On GitHub, Playwright fetches a browser of its own
    channel: onGitHub ? "chromium" : "chrome",
    launchOptions: { args: ["--enable-gpu"] },
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "laptop", use: { viewport: { width: 1440, height: 900 } } },
    {
      name: "phone",
      use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    },
  ],
  webServer: {
    // the same page as the one that goes live, plus one handle for the tests (see "MODE" in book.tsx)
    command: `npx vite build ${options} && npx vite preview ${options} --port ${PORT} --strictPort`,
    port: PORT,
  },
})
