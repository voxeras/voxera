# One image for every backend process: the customer API, the worker, and the admin and ops
# consoles (each console API also serves its built web app). Compose picks the command.
# Build it on the machine that runs it so the CPU architecture matches.

# Stage 1: just the package manifests and lockfile, so the dependency install below is only
# redone when dependencies change, not on every code change.
FROM node:20-bookworm-slim AS manifests
WORKDIR /src
COPY . .
RUN mkdir -p /out \
  && find . -name node_modules -prune -o \( -name package.json -o -name pnpm-lock.yaml -o -name pnpm-workspace.yaml -o -name .npmrc \) -type f -print \
     | while read -r f; do mkdir -p "/out/$(dirname "$f")" && cp "$f" "/out/$f"; done

FROM node:20-bookworm-slim
ENV NODE_ENV=production \
    CI=true \
    COREPACK_ENABLE_STRICT=0
# pnpm installed globally (not via Corepack): Corepack caches it per user and would try to
# download it again at startup for the unprivileged user the services run as.
RUN npm install -g pnpm@9.12.0 \
  && apt-get update && apt-get install -y --no-install-recommends ca-certificates tini curl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install only what the backend needs (not the Next.js web app or the mobile app).
COPY --from=manifests /out/ ./
RUN pnpm install --frozen-lockfile --prod=false \
      --filter "@voxera/api..." --filter "@voxera/worker..." \
      --filter "@voxera/admin-api..." --filter "@voxera/ops-api..." \
      --filter "@voxera/admin-web..." --filter "@voxera/ops-web..." \
  && pnpm store prune

# Then the source, and the two console web apps.
COPY . .
RUN pnpm --filter @voxera/admin-web exec vite build \
  && pnpm --filter @voxera/ops-web exec vite build

# Run as the unprivileged "node" user that the base image provides.
RUN chown -R node:node /app
USER node

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["pnpm", "--filter", "@voxera/api", "exec", "tsx", "src/server.ts"]
