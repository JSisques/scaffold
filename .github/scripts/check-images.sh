#!/usr/bin/env bash
# Builds the images of infra/compose, starts them as a deployment does and checks
# that they are ready. Leaves them in Docker as `images-<service>:latest`.
set -euo pipefail
cd "$(dirname "$0")/../../infra/compose"

# Compose names the images that it builds `<project>-<service>`: with the same
# prefix, compose.images.yml runs the ones of the build.
export COMPOSE_PROJECT_NAME=images IMAGE_PREFIX=images IMAGE_VERSION=latest
export POSTGRES_PASSWORD=ci
# setup:if api
# Nobody signs in, so the provider does not have to exist.
export AUTH_ISSUER=https://provider.example AUTH_AUDIENCE=scaffold-api
# setup:end
# setup:if web
export AUTH_CLIENT_ID=scaffold-web AUTH_CLIENT_SECRET=ci
export AUTH_REDIRECT_URI=http://localhost:8080/auth/callback
# setup:end

published=(docker compose -f compose.yml -f compose.images.yml)

finish() {
  status=$?
  [ "$status" -eq 0 ] || "${published[@]}" logs --tail 100 || true
  # Only the volumes of this project, `images`.
  "${published[@]}" down -v || true
  exit "$status"
}
trap finish EXIT

docker compose -f compose.yml build
# It also applies the migrations, and waits for the health checks.
"${published[@]}" up -d --wait
curl -fsS http://localhost:3000/health/ready # setup:if api
# setup:if web
curl -fsS http://localhost:8080/api/health/ready # through the web app

# While it stops, the web app goes on answering and tells the clients to close the
# connections that they keep.
"${published[@]}" kill --signal SIGTERM web
sleep 1
for path in / /api/health/ready; do
  curl -fsS -o /dev/null -D - "http://localhost:8080$path" | grep -i '^connection: close'
done
# setup:end
