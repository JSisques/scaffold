// The e2e suite runs against the docker-compose PostgreSQL unless told otherwise.
process.env["DATABASE_URL"] ||=
  "postgres://scaffold:scaffold@localhost:5432/scaffold";
