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
# Always into a variable: elsewhere, `set -e` does not see that the cluster gave no
# answer, which is not the same as no jobs.
jobs() { k get jobs -l "$component=migrations" -o "jsonpath=$1"; }
fail() {
  echo "$1 The apps were not changed." >&2
  exit 1
}

# To delete a job stops its migration in the middle.
active=$(jobs '{.items[?(@.status.ready>0)].metadata.name}')
[ -z "$active" ] ||
  fail "The migrations of another deployment are running."

# A job cannot be changed, so each deployment creates them again. It also waits for
# their pods to end: the new ones are found by the same name.
k delete jobs -l "$component=migrations" --cascade=foreground
# The cluster checks everything first: a migration must not run for apps that it then
# rejects.
kubectl apply -k "$overlay" --dry-run=server >/dev/null
kubectl apply -k "$overlay" -l "$component=migrations"

echo "Waiting for the migrations"
names=$(jobs '{.items[*].metadata.name}')
reported=
while true; do
  running=
  for job in $names; do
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
      # Else the ones that did not start would run later, once the cause is gone.
      pending=$(k get pods -l "$component=migrations" --field-selector status.phase=Pending \
        -o 'jsonpath={.items[*].metadata.labels.job-name}')
      for name in $pending; do
        k delete job "$name"
      done
      fail "$job cannot start: $waiting."
      ;;
    *)
      running=yes
      # Why the cluster has no place for it. It may still make one.
      unscheduled=$(k get pods -l "job-name=$job" -o 'jsonpath={.items[*].status.conditions[?(@.reason=="Unschedulable")].message}')
      if [ -n "$unscheduled" ] && [ "$unscheduled" != "$reported" ]; then
        echo "$job: $unscheduled"
        reported=$unscheduled
      fi
      ;;
    esac
  done
  [ -n "$running" ] || break
  sleep 2
done

kubectl apply -k "$overlay" -l "$component!=migrations"
apps=(
  api # setup:if api
  worker # setup:if worker
  web # setup:if web
)
for app in "${apps[@]}"; do
  k rollout status "deployment/$app"
done
