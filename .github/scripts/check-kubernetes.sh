#!/usr/bin/env bash
# Checks infra/kubernetes in a kind cluster of its own: deploys the local overlay
# as the README says, and then fails a migration, updates under load, stops the
# database and, if there are jobs, fills a queue. Needs Docker, kind and kubectl.
set -euo pipefail
cd "$(dirname "$0")/../.."

cluster=scaffold-check
apps=(
  api # setup:if api
  worker # setup:if worker
  web # setup:if web
)
first=${apps[0]}
work=$(mktemp -d)
# Never the clusters of who runs it.
export KUBECONFIG=$work/kubeconfig
deployed=$work/kubernetes
local=$deployed/overlays/local
cp -R infra/kubernetes "$deployed"

finish() {
  status=$?
  if [ "$status" -ne 0 ]; then
    echo "FAILED: ${step-start}"
    k get all || true
    k get events --sort-by=.lastTimestamp | tail -n 40 || true
    for app in "${apps[@]}"; do
      k logs "deployment/$app" --tail 50 || true
    done
  fi
  jobs -p | xargs kill 2>/dev/null || true
  kind delete cluster --name "$cluster" || true
  rm -rf "$work"
  exit "$status"
}
trap finish EXIT

check() {
  step=$1
  echo "--- $step"
}
k() { kubectl --namespace scaffold "$@"; }
deploy() { "$deployed/deploy.sh" "$local"; }
# Fails, and says why.
fails_with() {
  local reason=$1 output
  shift
  if output=$("$@" 2>&1); then return 1; fi
  echo "$output"
  grep -q "$reason" <<<"$output"
}
# Waits for up to two minutes.
eventually() {
  for _ in $(seq 60); do
    if "$@"; then return; fi
    sleep 2
  done
  return 1
}
use_version() {
  sed -i.bak "s/newTag: &version .*/newTag: \&version $1/" "$local/kustomization.yaml"
  grep -q "&version $1\$" "$local/kustomization.yaml"
}
running_version() { k get deployment "$first" -o "jsonpath={.spec.template.spec.containers[?(@.name==\"$first\")].image}"; }
# setup:if api
api_restarts() { k get pods -l app.kubernetes.io/name=api -o 'jsonpath={.items[*].status.containerStatuses[*].restartCount}'; }
api_addresses() { k get endpointslices -l kubernetes.io/service-name=api -o 'jsonpath={.items[*].endpoints[?(@.conditions.ready==true)].addresses}'; }
no_api_receives() { [ -z "$(api_addresses)" ]; }
two_api_pods() { [ "$(k get pods -l app.kubernetes.io/name=api -o name | wc -l | tr -d ' ')" = 2 ]; }
two_apis_ready() { [ "$(k get deployment api -o 'jsonpath={.status.readyReplicas}')" = 2 ]; }
# setup:end

check "Build the images"
images=()
for app in "${apps[@]}"; do
  docker build -f "apps/$app/Dockerfile" -t "scaffold-$app:local" .
  docker tag "scaffold-$app:local" "scaffold-$app:next"
  images+=("scaffold-$app:local" "scaffold-$app:next")
done
# A version whose migration fails.
for app in "${apps[@]}"; do
  docker build -t "scaffold-$app:broken" - <<DOCKERFILE
FROM scaffold-$app:local
USER root
RUN mkdir -p dist && echo 'throw new Error("the migration is broken")' >dist/migrate.js
USER 1000
DOCKERFILE
  images+=("scaffold-$app:broken")
done

check "Create the cluster"
kind create cluster --name "$cluster" --wait 2m
kind load docker-image --name "$cluster" "${images[@]}"
kubectl create namespace scaffold
# Rejects the pods that run as root or can gain privileges.
kubectl label namespace scaffold pod-security.kubernetes.io/enforce=restricted

check "The manifests to copy are valid"
kubectl apply -k "$deployed/overlays/example" --dry-run=server

check "Nothing starts without its secret"
fails_with 'secret "scaffold" not found' deploy
fails_with NotFound k get deployment "$first"
# No migration is left to run later, when the secret exists.
[ -z "$(k get jobs -o name)" ]

check "Deploy"
password=$(openssl rand -hex 16)
secrets=(
  --from-literal=POSTGRES_PASSWORD="$password"
  --from-literal=DATABASE_URL="postgres://scaffold:$password@postgres:5432/scaffold"
  --from-literal=REDIS_URL=redis://redis:6379 # setup:if redis
  --from-literal=AUTH_CLIENT_SECRET=any # setup:if web
)
k create secret generic scaffold "${secrets[@]}"
kubectl apply -k "$local/services"
k rollout status statefulset/postgres
k rollout status deployment/redis # setup:if redis
deploy

# setup:if api
check "The api is ready, and takes the tokens of the provider"
k port-forward deployment/api 3000 8090 >/dev/null &
eventually curl -fsS http://localhost:3000/health/ready
token=$(curl -fsS http://localhost:8090/default/token -d grant_type=password \
  -d username=me -d password=any -d scope=openid -d client_id=me -d client_secret=any |
  tr -d '\n' | sed -E 's/.*"access_token" *: *"([^"]+)".*/\1/')
# setup:if web
k port-forward service/web 8080 >/dev/null &
eventually curl -fsS http://localhost:8080/api/health/ready
# setup:end
# setup:if web&notes&rest
curl -fsS http://localhost:8080/api/v1/notes -H "authorization: Bearer $token" \
  -H 'content-type: application/json' -d '{"title":"Hello","content":"First note"}'
echo
# setup:end
# setup:end

check "Nothing is reachable from outside the cluster"
[ "$(k get services -o 'jsonpath={.items[*].spec.type}' | tr ' ' '\n' | sort -u)" = ClusterIP ]
[ -z "$(k get ingresses -o name)" ]

check "A migration that fails leaves the apps as they were"
use_version broken
fails_with "the migration is broken" deploy
k logs "job/$first-migrations" 2>&1 | grep "the migration is broken"
[ "$(running_version)" = "scaffold-$first:local" ]
# setup:if api
curl -fsS http://localhost:3000/health/ready
echo
# setup:end

check "Without an answer from the cluster, the apps are not updated"
mkdir "$work/bin"
# A kubectl that cannot list the migrations that it waits for.
cat >"$work/bin/kubectl" <<SHIM
#!/usr/bin/env bash
case "\$*" in
*"get jobs"*ready*) ;;
*"get jobs"*) echo "no answer" >&2 && exit 1 ;;
esac
exec "$(command -v kubectl)" "\$@"
SHIM
chmod +x "$work/bin/kubectl"
use_version next
PATH="$work/bin:$PATH" fails_with "no answer" deploy
[ "$(running_version)" = "scaffold-$first:local" ]
k wait job --all --for=condition=complete --timeout=2m

# setup:if api
check "The same version can be deployed again, with two replicas"
use_version local
# And without a limit of requests, for the next check.
sed -i.bak -e 's/count: 1/count: 2/' -e 's/^    literals:/&\
      - RATE_LIMIT=1000000/' "$local/kustomization.yaml"
deploy
two_apis_ready

check "An update loses no request"
# The pods of the earlier deployment still have the limit of requests.
eventually two_api_pods
# From inside the cluster, through the services, and with new and kept connections.
# Not to /health/ready, which answers 503 on purpose while the api stops.
sed "s/THE_TOKEN/$token/" <<'YAML' | k apply -f -
apiVersion: v1
kind: Pod
metadata:
  name: load
spec:
  restartPolicy: Never
  automountServiceAccountToken: false
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    seccompProfile: { type: RuntimeDefault }
  containers:
    - name: load
      image: scaffold-api:local
      securityContext:
        allowPrivilegeEscalation: false
        capabilities: { drop: [ALL] }
      command:
        - node
        - -e
        - |
          const http = require("node:http");
          const gateways = [
            "http://api:3000",
            "http://web:8080/api", // setup:if web
          ];
          // Reads the database, if an endpoint does.
          let path = "/health/live";
          path = "/v1/notes"; // setup:if notes&rest
          const urls = gateways.map((gateway) => gateway + path);
          let sent = 0, lost = 0, stopping = false;
          process.on("SIGTERM", () => (stopping = true));
          const headers = { authorization: "Bearer THE_TOKEN" };
          const get = (url, agent) => new Promise((resolve, reject) => {
            http.get(url, { agent, headers, timeout: 10_000 }, (answer) => {
              answer.resume().on("end", () => answer.statusCode === 200
                ? resolve() : reject(new Error(`status ${answer.statusCode}`)));
              answer.on("error", reject);
            }).on("timeout", function () { this.destroy(new Error("timeout")); }).on("error", reject);
          });
          async function client(url, keepAlive) {
            const agent = new http.Agent({ keepAlive });
            while (!stopping) {
              sent++;
              await get(url, agent).catch((error) => {
                lost++;
                console.log(url, keepAlive ? "kept" : "new", error.message);
              });
              await new Promise((resolve) => setTimeout(resolve, 20));
            }
            agent.destroy();
          }
          const clients = urls.flatMap((url) => [true, true, false, false].map((keep) => client(url, keep)));
          Promise.all(clients).then(() => console.log(`sent ${sent > 500 ? "enough" : sent}, lost ${lost}`));
YAML
k wait pod/load --for=condition=Ready --timeout=1m
use_version next
deploy
[ "$(running_version)" = scaffold-api:next ]
# The old pods are still ending.
eventually two_api_pods
k logs load --follow >"$work/load" &
following=$!
k exec load -- kill -TERM 1
wait "$following"
cat "$work/load"
grep -q "sent enough, lost 0" "$work/load"

check "Without the database no api receives requests, and none is restarted"
eventually two_apis_ready
before=$(api_restarts)
k scale statefulset/postgres --replicas=0
eventually no_api_receives
# Longer than what the liveness check waits.
sleep 75
no_api_receives
[ "$(api_restarts)" = "$before" ]
k scale statefulset/postgres --replicas=1
eventually two_apis_ready
# setup:end

# setup:if jobs
check "The workers follow the jobs that wait"
cat >>"$local/kustomization.yaml" <<'YAML'

components:
  - ../../components/worker-autoscaling
YAML
# The cluster does not have KEDA yet, so not even the migrations run.
fails_with "ensure CRDs are installed first" deploy
[ -z "$(k get jobs -o name)" ]
# As the README says.
keda=$(grep -o 'https://github.com/kedacore/keda/releases/download/[^ ]*' infra/kubernetes/README.md)
kubectl apply --server-side -f "$keda" >/dev/null
kubectl --namespace keda wait deployment --all --for=condition=Available --timeout=3m
k patch secret scaffold \
  -p '{"stringData":{"REDIS_ADDRESS":"redis.scaffold.svc.cluster.local:6379","REDIS_PASSWORD":""}}'
# It removes workers after 5 minutes: here, after 10 seconds.
cat >>"$deployed/components/worker-autoscaling/kustomization.yaml" <<'YAML'
  - target:
      kind: ScaledObject
    patch: |
      - op: add
        path: /spec/advanced
        value:
          horizontalPodAutoscalerConfig:
            behavior:
              scaleDown:
                stabilizationWindowSeconds: 10
YAML
deploy
k wait scaledobject/worker --for=condition=Ready --timeout=2m
workers_are() { [ "$(k get deployment worker -o 'jsonpath={.spec.replicas}/{.status.readyReplicas}')" = "$1/$1" ]; }
workers_are 1
# The jobs cannot end while another session has their table.
k exec postgres-0 -- psql -U scaffold -c \
  "SET application_name = 'blocker'; BEGIN; LOCK TABLE note_report; SELECT pg_sleep(600)" >/dev/null 2>&1 &
table_is_locked() {
  [ "$(k exec postgres-0 -- psql -U scaffold -qAt -c \
    "SELECT count(*) FROM pg_locks WHERE granted AND mode = 'AccessExclusiveLock' AND relation = 'note_report'::regclass")" = 1 ]
}
eventually table_is_locked
k port-forward service/api 3001:3000 >/dev/null &
eventually curl -fsS http://localhost:3001/health/ready
# More than 20 wait, with 10 for each worker.
for _ in $(seq 29); do
  curl -fsS -X POST http://localhost:3001/v1/notes/reports -H "authorization: Bearer $token" >/dev/null
done
eventually workers_are 3
# A deployment does not go back to one, not even for a moment.
worker_changes() { k get deployment worker -o 'jsonpath={.metadata.generation}'; }
before=$(worker_changes)
deploy
[ "$(worker_changes)" = "$before" ]
k exec postgres-0 -- psql -U scaffold -c \
  "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE application_name = 'blocker'"
eventually workers_are 1

check "Without the component, one worker is left"
k delete scaledobject,triggerauthentication --all
k scale deployment/worker --replicas=3
sed -i.bak '/^components:/,$d' "$local/kustomization.yaml"
deploy
[ -z "$(k get hpa -o name)" ]
eventually workers_are 1
# setup:end
