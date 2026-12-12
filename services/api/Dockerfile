# Build context: the repo root. In the dev target docker-compose.dev.yml mounts src/ over the source.

FROM node:24-alpine AS base
RUN npm i -g pnpm@12.18.0
ENV pnpm_config_verify_deps_before_run=false \
    CI=true
WORKDIR /repo

FROM base AS deps
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY services/api/package.json services/api/
# esbuild's install script runs because pnpm-workspace.yaml allows it (allowBuilds).
RUN pnpm install --frozen-lockfile --filter api...

FROM deps AS dev
# Includes seed-images/, which the seed reads relative to src/ under tsx.
COPY services/api /repo/services/api
WORKDIR /repo/services/api
# Poll the mounted source: an editor or `git apply` that replaces a file (a new inode) is invisible to
# inotify after the first time, and every edit must reload.
ENV NODE_ENV=development \
    CHOKIDAR_USEPOLLING=1 \
    CHOKIDAR_INTERVAL=300
EXPOSE 3000
CMD ["pnpm", "--filter", "api", "dev"]

FROM deps AS build
COPY services/api /repo/services/api
RUN pnpm --filter api build

FROM base AS prod-deps
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY services/api/package.json services/api/
RUN pnpm install --frozen-lockfile --filter api... --prod

FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /repo
COPY --from=prod-deps /repo /repo
COPY --from=build /repo/services/api/dist /repo/services/api/dist
# The seed reads its question images from here (new URL('../../../seed-images/', …) from dist/database/seed/seed.js).
COPY services/api/seed-images /repo/services/api/seed-images
WORKDIR /repo/services/api
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
