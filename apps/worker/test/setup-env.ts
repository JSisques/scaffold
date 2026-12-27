// The e2e suite runs against the docker-compose services unless told otherwise.
// Database 15 of Redis, so that it does not take the jobs of `pnpm dev`.
process.env["DATABASE_URL"] ||=
  "postgres://scaffold:scaffold@localhost:5432/scaffold";
process.env["REDIS_URL"] ||= "redis://localhost:6379/15";
delete process.env["WORKER_PORT"];
