#!/usr/bin/env bash
# Runs the setup with the given arguments, and then what the CI of that project runs.
# It changes the whole repository: outside of CI, only in a copy. Needs Docker.
#   GENERATE="--transports rest" .github/scripts/check-setup.sh --apps api --transports rest
set -euo pipefail
cd "$(dirname "$0")/../.."

each() { for app in api worker; do if [ -f "apps/$app/package.json" ]; then "$@" "$app"; fi; done; }
start() { docker compose -f "apps/$1/docker-compose.yml" up -d --wait; }
migrate() { pnpm --filter "@repo/$1" db:migrate && pnpm --filter "@repo/$1" db:migration:check; }
e2e() { pnpm --filter "@repo/$1" test:e2e; }
has_script() { node -e 'process.exit(require("./package.json").scripts[process.argv[1]] ? 0 : 1)' "$1"; }

# It also installs, and runs the checks and the unit tests.
pnpm run setup --name my-project "$@" </dev/null
pnpm install --frozen-lockfile
git add -A

each start
# The e2e tests of both apps use the same database.
export DATABASE_URL=postgres://my-project:my-project@localhost:5432/my-project
export REDIS_URL=redis://localhost:6379
each migrate
each e2e
if [ -d apps/e2e ]; then
  pnpm --filter @repo/e2e exec playwright install-deps chromium
  pnpm --filter @repo/e2e test:e2e --forbid-only
fi

for script in openapi graphql proto; do
  if has_script "$script"; then pnpm run "$script"; fi
done
# The generated files were up to date.
git diff --exit-code

for overlay in infra/kubernetes/overlays/*/; do
  if [ -d "$overlay" ]; then kubectl kustomize "$overlay" >/dev/null; fi
done
.github/scripts/check-images.sh

# The generators only offer what is left.
if has_script gen:worker; then pnpm gen:worker --name other </dev/null; fi
if has_script gen:context; then
  # Unquoted: each word is an argument.
  # shellcheck disable=SC2086
  pnpm gen:context --context tags --entity tag --plural tags --field name:string:max=80 \
    --operations create,search,update,delete ${GENERATE:-} </dev/null
fi
pnpm run check
pnpm run test
