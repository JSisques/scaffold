# syntax=docker/dockerfile:1
# Image of @repo/worker. The build context is the repository root:
#   docker build -f apps/worker/Dockerfile .
FROM node:26-alpine AS build
WORKDIR /repo
ENV CI=true
COPY package.json ./
# Node no longer ships corepack: install the pnpm that `packageManager` pins.
RUN npm install -g "$(node -p "require('./package.json').packageManager")"
COPY . .
RUN --mount=type=cache,id=pnpm-store,target=/pnpm-store \
  pnpm install --frozen-lockfile --filter "@repo/worker..." --store-dir /pnpm-store
# With the workspace packages that the app imports.
RUN pnpm --filter "@repo/worker..." build
RUN --mount=type=cache,id=pnpm-store,target=/pnpm-store \
  pnpm --filter @repo/worker deploy --prod --legacy --store-dir /pnpm-store /deploy

# One-shot migrations. Apart from `worker` because the MikroORM CLI is a
# development dependency.
FROM build AS migrate
WORKDIR /repo/apps/worker
USER node
CMD ["node_modules/.bin/mikro-orm", "migration:up"]

FROM node:26-alpine AS worker
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /deploy/package.json ./
COPY --from=build /deploy/node_modules ./node_modules
COPY --from=build /repo/apps/worker/dist ./dist
USER node
# Only for the health checks.
EXPOSE 3001
CMD ["node", "dist/main.js"]
