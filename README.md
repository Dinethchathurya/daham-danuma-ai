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
`dinethchathurya/daham-danuma-ai`. It runs on pushes to `main`, tags matching
`v*`, and manual runs from GitHub's Actions tab.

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

