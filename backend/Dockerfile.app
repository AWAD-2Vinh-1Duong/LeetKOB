# Build from the repository root (npm workspaces share one lockfile):
#   docker build -f backend/Dockerfile.app --target api .
FROM node:22-slim AS base
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --omit=dev --ignore-scripts -w backend && npm cache clean --force
COPY backend/src backend/src
COPY backend/migrations backend/migrations
ARG APP_COMMIT_SHA=dev
ARG APP_VERSION
ARG APP_TAG
ENV APP_COMMIT_SHA=${APP_COMMIT_SHA} APP_VERSION=${APP_VERSION} APP_TAG=${APP_TAG}
WORKDIR /app/backend

FROM base AS api
COPY backend/scripts ./scripts
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]

FROM base AS worker
COPY --from=docker:27-cli /usr/local/bin/docker /usr/local/bin/docker
CMD ["node", "src/worker.js"]
