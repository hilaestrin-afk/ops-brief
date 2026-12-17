# Ops Brief in a container, so a company can run it privately inside its own network.
#
#   docker build -t ops-brief .
#   docker run --rm -p 3000:3000 --read-only --tmpfs /tmp --cap-drop ALL \
#     --security-opt no-new-privileges ops-brief
#
# With no Jira login it shows the Keel demo. For your own Jira, see
# docs/run-with-docker.md.
#
# Safety: runs as a user with no rights (not root), on a read-only file
# system, with no shell tools beyond what Node needs, and no secrets inside.

# The base image is pinned to an exact build, so a changed tag can't change
# what we ship. Dependabot proposes updates.
ARG NODE_IMAGE=node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400

# 1. Install exactly the locked libraries.
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund

# 2. Build the app into Next.js's small standalone server.
FROM ${NODE_IMAGE} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 OPS_BRIEF_STANDALONE=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# 3. The image that runs: only the built server, nothing to build with.
FROM ${NODE_IMAGE} AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
# npm and its bundled tools aren't needed to run, so they don't ship.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx \
    /usr/local/lib/node_modules/corepack /usr/local/bin/corepack /opt/yarn* /usr/local/bin/yarn*
# Files belong to root and are read-only to the app; it runs as "node" (uid 1000).
COPY --from=build --chown=root:root /app/.next/standalone ./
COPY --from=build --chown=root:root /app/.next/static ./.next/static
COPY --from=build --chown=root:root /app/examples ./examples
COPY --from=build --chown=root:root /app/ops-brief.config.example.yaml ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "server.js"]
