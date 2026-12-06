# One image for every backend process: the customer API, the worker, and the admin and ops
# consoles (each console API also serves its built web app). Compose picks the command.
# Build it on the server itself so the CPU architecture matches (Oracle's free VMs are ARM).
FROM node:20-bookworm-slim

ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    NODE_ENV=production \
    CI=true
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate \
  && apt-get update && apt-get install -y --no-install-recommends ca-certificates tini curl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install only what the backend needs (not the Next.js web app or the mobile app).
COPY . .
RUN pnpm install --frozen-lockfile --prod=false \
      --filter "@voxera/api..." --filter "@voxera/worker..." \
      --filter "@voxera/admin-api..." --filter "@voxera/ops-api..." \
      --filter "@voxera/admin-web..." --filter "@voxera/ops-web..." \
  && pnpm --filter @voxera/admin-web exec vite build \
  && pnpm --filter @voxera/ops-web exec vite build \
  && pnpm store prune

# Run as the unprivileged "node" user that the base image provides.
RUN chown -R node:node /app
USER node

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["pnpm", "--filter", "@voxera/api", "exec", "tsx", "src/server.ts"]
