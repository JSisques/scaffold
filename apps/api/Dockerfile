# syntax=docker/dockerfile:1
# Image of @repo/api. The build context is the repository root:
#   docker build -f apps/api/Dockerfile .
FROM node:26-alpine AS build
WORKDIR /repo
ENV CI=true
COPY package.json ./
# Node no longer ships corepack: install the pnpm that `packageManager` pins.
RUN npm install -g "$(node -p "require('./package.json').packageManager")"
COPY . .
RUN --mount=type=cache,id=pnpm-store,target=/pnpm-store \
  pnpm install --frozen-lockfile --filter "@repo/api..." --store-dir /pnpm-store
# With the workspace packages that the app imports.
RUN pnpm --filter "@repo/api..." build
RUN --mount=type=cache,id=pnpm-store,target=/pnpm-store \
  pnpm --filter @repo/api deploy --prod --legacy --store-dir /pnpm-store /deploy

# One-shot migrations. Apart from `api` because the MikroORM CLI is a
# development dependency.
FROM build AS migrate
WORKDIR /repo/apps/api
USER node
CMD ["node_modules/.bin/mikro-orm", "migration:up"]

FROM node:26-alpine AS api
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /deploy/package.json ./
COPY --from=build /deploy/node_modules ./node_modules
COPY --from=build /repo/apps/api/dist ./dist
USER node
# HTTP and gRPC.
EXPOSE 3000 50051
CMD ["node", "dist/main.js"]
