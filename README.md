# daham-danuma-ai

Build and run the production image (demo mode):

```sh
docker build -f prod.dockerfile -t daham-danuma-ai:prod .
docker run -d --name daham-danuma-ai --restart unless-stopped --init \
  -p 127.0.0.1:3000:3000 daham-danuma-ai:prod
```

Open http://localhost:3000. For public deployments, place a reverse proxy with
HTTPS in front of port 3000.

To connect to the backend, build with API mode and the backend origin:

```sh
docker build -f prod.dockerfile -t daham-danuma-ai:prod \
  --build-arg NEXT_PUBLIC_DAHAM_MODE=api \
  --build-arg DAHAM_API_ORIGIN=https://api.example.com .
```

Both values are fixed at build time; changing them requires rebuilding the image.
The backend origin must be reachable from the running container. Do not pass
credentials through build arguments. Local `.env` files are excluded from the
build context.

The production image runs the Next.js standalone server as a non-root user and
includes an HTTP health check. `PORT` can be overridden at runtime; adjust the
published container port accordingly. The existing `Dockerfile` and
`compose.yaml` continue to run the development server.

## Docker Hub pipeline

`.github/workflows/docker-build-push.yaml` builds `prod.dockerfile` and pushes
one multi-platform image for `linux/amd64` and `linux/arm64` to
`dinethchathurya/daham-danuma-ai`. On pushes to `main`, it runs only when app
source, public assets, dependencies, build configuration, `prod.dockerfile`,
`.dockerignore`, or this workflow changes. README, documentation, and development
Docker/Compose changes alone skip both publishing and the Kubernetes manifest
update. If you add another build input directory or configuration file, add it
to the workflow's `paths` list.

Tags matching `v*` and manual runs from GitHub's Actions tab still publish even
when app files have not changed. Use a manual run after changing build-time
Actions variables; changing variables alone does not trigger a build.

BuildKit imports and exports GitHub Actions layer caches, including intermediate
stages (`mode=max`). The dependency stage reuses `npm ci` when `package.json` and
`package-lock.json` are unchanged; app changes still rerun `npm run build`.
Documentation and repository metadata are excluded from the Docker context so
they do not invalidate the app build cache. The first run or an evicted cache
requires a fresh build. Cache reuse speeds up builds; it does not skip publishing
on an event that is configured to run.

Before running it, add the repository Actions secret `DOCKERHUB_TOKEN`: a
Docker Hub access token for `dinethchathurya` with write access to this image
repository. Ensure the Docker Hub repository exists.

For API mode, set the repository Actions variables `NEXT_PUBLIC_DAHAM_MODE=api`
and `DAHAM_API_ORIGIN=https://your-backend.example.com`. Without these variables,
the pipeline builds demo mode. These are build-time values, not secrets.

Every run publishes a unique tag using the branch/release name, commit SHA,
GitHub run ID, and attempt number, including when rerunning the same commit:

```text
dinethchathurya/daham-danuma-ai:build-main-a1b2c3d4e5f6-123456789-1
```

The published tag, digest, and pull command appear in the workflow run summary.
Use that tag to pull or deploy; Docker selects the matching CPU architecture.

### Update Kubernetes manifests in another repository

After a successful image push, the `update-k8s-manifests` job updates the named
container to the exact image tag produced by that build, then commits and pushes
the manifests to your Kubernetes repository. YAML editing runs directly inside
the workflow; no separate update script is needed. The job runs for the same events as
the build, including release tags and manual runs. Workflow runs share a
concurrency group so their builds and manifest updates do not overlap.

In **this application's repository**, open **Settings → Secrets and variables →
Actions** and configure these secrets:

| Secret | Value |
| --- | --- |
| `DOCKERHUB_TOKEN` | Existing Docker Hub token with image push access. |
| `K8S_REPO_TOKEN` | New fine-grained GitHub personal access token with access to the Kubernetes repository and **Contents: Read and write** permission. |

Create the GitHub token under **GitHub Settings → Developer settings → Personal
access tokens → Fine-grained tokens**. Select the target repository's owner as
the resource owner and select only the Kubernetes repository. The token owner
must have write access; obtain organization approval if required. The default
`GITHUB_TOKEN` is scoped to this repository and cannot push to the other one.

Add these **Actions variables** in this application's repository (not secrets):

| Variable | Example | Purpose |
| --- | --- | --- |
| `K8S_REPOSITORY` | `Dinethchathurya/daham-danuma-ai-k8s` | Optional override; defaults to this Kubernetes repository. |
| `K8S_BRANCH` | `main` | Existing target branch; defaults to `main`. |
| `K8S_MANIFEST_PATHS` | `k8s/deployment.yaml` | Optional override; defaults to this file. For multiple files, use exact paths relative to the target repository, one per line. No globs or directories. |
| `K8S_CONTAINER_NAME` | `daham-danuma-ai` | Container `name` in the selected workloads, not the Deployment name. |

The editor handles plain Kubernetes YAML, including multiple documents, `List`,
Pod, Deployment, StatefulSet, DaemonSet, ReplicaSet, ReplicationController, Job,
and CronJob resources. It updates matching containers and init containers in
each configured file while retaining YAML comments and quotes; formatting may
be normalized. Other container images remain unchanged. Every selected file
must contain the named container; a missing file or container fails the job
before committing. Helm templates and Kustomize image overrides require a
different update mechanism.

The target branch must allow direct pushes by the token owner. If its rules
require pull requests, use an allowed deployment branch or change this job to
open a pull request. Concurrent conflicting manifest edits fail instead of being
force-pushed. Missing configuration fails the manifest job; the already-pushed
Docker image remains available.

This job changes Git only. Argo CD, Flux, or your existing deployment automation
must watch the target branch to apply the change to the cluster. No kubeconfig
or Kubernetes credentials are required by this workflow.

