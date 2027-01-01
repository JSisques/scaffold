import { defineConfig, devices } from "@playwright/test";

// Where `preview` of the web app listens, and where its proxy sends `/api`.
const WEB_URL = "http://localhost:4173";
const API_URL = "http://localhost:3000";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  use: { baseURL: WEB_URL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: devices["Desktop Chrome"] }],
  // The builds, and never a server that was already there: it could be the
  // development one.
  webServer: [
    {
      name: "api",
      command:
        "docker compose -f ../api/docker-compose.yml up -d --wait && pnpm --filter @repo/api db:migrate && pnpm --filter @repo/api start",
      url: `${API_URL}/health/live`,
      env: {
        DATABASE_URL: "postgres://scaffold:scaffold@localhost:5432/scaffold",
        // setup:if jobs|events
        // The api needs the variable, but these tests do not need Redis.
        REDIS_URL: "redis://localhost:6379",
        // setup:end
        // All the tests are the same client.
        RATE_LIMIT: "10000",
        // The provider of the compose file, which accepts any secret.
        AUTH_ISSUER: "http://localhost:8090/default",
        AUTH_AUDIENCE: "scaffold-api",
        AUTH_CLIENT_ID: "scaffold-web",
        AUTH_CLIENT_SECRET: "local-secret",
        AUTH_REDIRECT_URI: `${WEB_URL}/auth/callback`,
      },
      reuseExistingServer: false,
      // The first time it downloads the images.
      timeout: 180_000,
    },
    {
      name: "web",
      command: "pnpm --filter @repo/web preview --strictPort",
      url: WEB_URL,
      reuseExistingServer: false,
    },
  ],
});
