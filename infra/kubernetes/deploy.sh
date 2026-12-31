#!/usr/bin/env bash
# Deploys an overlay to the cluster of the current context of kubectl: runs the
# migrations and, only if they end well, updates the apps. See README.md.
#   ./deploy.sh overlays/example
set -euo pipefail

overlay=${1:?usage: deploy.sh <overlay>}
namespace=$(sed -n 's/^namespace: *//p' "$overlay/kustomization.yaml")
: "${namespace:?missing in $overlay/kustomization.yaml}"
component=app.kubernetes.io/component

k() { kubectl --namespace "$namespace" "$@"; }
jobs() { k get jobs -l "$component=migrations" -o "jsonpath=$1"; }
fail() {
  echo "$1 The apps were not changed." >&2
  exit 1
}

# To delete a job stops its migration in the middle.
[ -z "$(jobs '{.items[?(@.status.ready>0)].metadata.name}')" ] ||
  fail "The migrations of another deployment are running."

# A job cannot be changed, so each deployment creates them again.
k delete jobs -l "$component=migrations"
kubectl apply -k "$overlay" -l "$component=migrations"

echo "Waiting for the migrations"
while true; do
  running=
  for job in $(jobs '{.items[*].metadata.name}'); do
    state=$(k get job "$job" -o 'jsonpath={.status.conditions[?(@.status=="True")].type}')
    waiting=$(k get pods -l "job-name=$job" -o 'jsonpath={.items[*].status.containerStatuses[*].state.waiting.reason}')
    case "$state/$waiting" in
    *Failed*)
      k logs "job/$job" >&2 || true
      fail "$job failed. To see this again: kubectl -n $namespace logs job/$job."
      ;;
    *Complete*) ;;
    */*BackOff | */CreateContainer*Error | */InvalidImageName | */ErrImageNeverPull)
      k get events --field-selector type=Warning >&2 || true
      fail "$job cannot start: $waiting."
      ;;
    *) running=yes ;;
    esac
  done
  [ -n "$running" ] || break
  sleep 2
done

kubectl apply -k "$overlay" -l "$component!=migrations"
for app in api worker web; do
  k rollout status "deployment/$app"
done
