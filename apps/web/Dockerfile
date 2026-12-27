# syntax=docker/dockerfile:1
# Image of @repo/web. The build context is the repository root:
#   docker build -f apps/web/Dockerfile .
FROM node:26-alpine AS build
WORKDIR /repo
ENV CI=true
COPY package.json ./
# Node no longer ships corepack: install the pnpm that `packageManager` pins.
RUN npm install -g "$(node -p "require('./package.json').packageManager")"
COPY . .
RUN --mount=type=cache,id=pnpm-store,target=/pnpm-store \
  pnpm install --frozen-lockfile --filter "@repo/web..." --store-dir /pnpm-store
RUN pnpm --filter @repo/web build

FROM caddy:2-alpine
COPY apps/web/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /repo/apps/web/dist /srv
USER nobody
EXPOSE 8080
