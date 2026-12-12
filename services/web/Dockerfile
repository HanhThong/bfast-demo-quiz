# Built from the repo root (docker-compose.yml): docker build -f services/web/Dockerfile .
# The same image in production and in every BFAST environment.

FROM node:24-alpine AS deps
RUN npm i -g pnpm@12.18.0
WORKDIR /repo
# Only the manifests: this layer is rebuilt when a dependency changes, not when code does.
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY services/web/package.json services/web/
RUN pnpm install --frozen-lockfile --filter web...

FROM deps AS build
WORKDIR /repo/services/web
COPY services/web/ ./
RUN pnpm build

FROM nginx:alpine
COPY services/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/services/web/dist /usr/share/nginx/html
EXPOSE 80
