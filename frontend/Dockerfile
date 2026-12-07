# Builds the frontend and serves it from Caddy (see Caddyfile). Build from the repository
# root (npm workspaces share one lockfile):
#   docker build -f frontend/Dockerfile .
# The image holds only static files: no secret, no .env value reaches it.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --ignore-scripts -w frontend
COPY frontend/ frontend/
RUN npm run build -w frontend

FROM caddy:2-alpine
COPY --from=build /app/frontend/dist /srv/web
