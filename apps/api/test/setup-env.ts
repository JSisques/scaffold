// The e2e suite runs against the docker-compose PostgreSQL unless told otherwise.
process.env["DATABASE_URL"] ||=
  "postgres://scaffold:scaffold@localhost:5432/scaffold";
// The tests of the traces give it to the app that they start.
delete process.env["OTEL_EXPORTER_OTLP_ENDPOINT"];
// The tests that need metrics set their own token.
delete process.env["METRICS_TOKEN"];
// Jobs and messaging: always database 15 of Redis, so that the tests do not take the jobs of
// `pnpm dev`.
const redisUrl = new URL(process.env["REDIS_URL"] || "redis://localhost:6379");
redisUrl.pathname = "/15";
process.env["REDIS_URL"] = redisUrl.href;
