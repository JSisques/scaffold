// The e2e suite runs against the docker-compose PostgreSQL unless told otherwise.
process.env["DATABASE_URL"] ||=
  "postgres://scaffold:scaffold@localhost:5432/scaffold";
// The tests of the traces give it to the app that they start.
delete process.env["OTEL_EXPORTER_OTLP_ENDPOINT"];
// The tests that need metrics set their own token.
delete process.env["METRICS_TOKEN"];
// setup:if jobs|events
// Always database 15 of Redis, so that the tests do not take the jobs of
// `pnpm dev`.
const redisUrl = new URL(process.env["REDIS_URL"] || "redis://localhost:6379");
redisUrl.pathname = "/15";
process.env["REDIS_URL"] = redisUrl.href;
// setup:end
// Authentication: `testProvider`, which `startApp` calls, gives the issuer of the
// tests. Until then, one that nothing asks for.
process.env["AUTH_ISSUER"] = "http://127.0.0.1:1";
process.env["AUTH_AUDIENCE"] = "scaffold-api";
delete process.env["AUTH_PERMISSIONS_CLAIM"];
delete process.env["AUTH_TENANT_CLAIM"];
// setup:if web
process.env["AUTH_CLIENT_ID"] = "scaffold-web";
process.env["AUTH_CLIENT_SECRET"] = "s3cret:+ /%";
process.env["AUTH_REDIRECT_URI"] = "http://localhost:5173/auth/callback";
delete process.env["AUTH_SCOPE"];
// setup:end
