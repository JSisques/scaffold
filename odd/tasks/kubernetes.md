# Deploy to Kubernetes

Issue: https://github.com/JSisques/scaffold/issues/97. One pull request, `feat/infra-kubernetes`.

## Specs

- S1. "Following the README on an empty kind cluster, `/health/ready` answers 200 and creating a note works"
- S2. "CI does the same deployment, and a pull request that breaks the manifests fails"
- S3. "A migration that fails does not replace the running api, and its logs are easy to find"
- S4. "The migrations can run again for each version, although the pod template of a `Job` cannot be changed once created"
- S5. "An update with two replicas does not lose requests"
- S6. "If the database goes down, the pods stop receiving requests but are not restarted"
- S7. "Nothing is reachable from outside the cluster"
- S8. "No secret is in the repository, and the api does not start without its own"
- S9. "The api and its migrations use the same version, set in one place, and never `latest`"
- S10. "The README explains how to deploy, update, go back to an earlier version and remove everything, says that going back does not undo the migrations, and how to pull private images"
- S11. "The README warns that any pod of the cluster can reach the api while it has no authentication"
- S12. "`infra/README.md` no longer lists Kubernetes as not implemented"
- S13. "the containers do not run as root, cannot gain privileges and do not mount the token of the service account". "CPU and memory requests and a memory limit, and a rolling update."
- S14. "#90 adds the image of the web app, and #64 the worker with Redis. Whichever is done later adds its manifests here."
- S15. "3 copias de la api y que los workers escalen con el trafico de redis"

Out of scope: "Creating the cluster, and a domain or HTTPS. PostgreSQL in production inside the cluster, and its backups. Autoscaling (except S15), GitOps (Argo CD, Flux) and a secrets manager. `infra/aws`."

## Tasks

- [x] T1. Manifests, `deploy.sh`, test in CI and READMEs (S1-S14). Inline.
- [x] T2. Pull request.
- [x] T3. Three copies of the api in the example, and an optional component with KEDA for the workers (S15). Inline.

## Log

- L1. "En su propio wortree tenemos que hacer esta https://github.com/JSisques/scaffold/issues/97"
- L2. #37, #64 and #90 are done, so the worker and the web app are here too, and the api has authentication: the warning of S11 says what a pod can still do.
- L3. T1 done: `.github/scripts/check-kubernetes.sh` passes in a kind cluster with Kubernetes 1.37. The real overlay was only checked against the server, without starting it: there is no published release yet.
- L4. `/health/ready` answers 503 on purpose while the api stops, so the update under load is measured with `GET /v1/notes`.
- L5. Independent verification and native review: one failed `kubectl` call made `deploy.sh` go on without waiting for the migrations. Fixed, with a check that failed with the earlier script. Also fixed: a job that cannot start is deleted, so it does not run later; the pods of the earlier jobs end first; a pod without a place says why; and gaps of the README.
- L6. "y si quiero 3 copias de la api y que los workers escalen con el trafico de redis?" and, to doing it in another pull request, "Hazlo aqui". It is a component that each overlay adds, because it needs KEDA in the cluster.
- L7. The test found that, when no migration could start, `deploy.sh` only deleted the first job and the other ran later. It now deletes all the ones that did not start.
- L8. The verification found that the steps to stop using the component could leave workers, and that without KEDA the migrations ran before the deployment failed. Both fixed. Not tried: a Redis with TLS.
