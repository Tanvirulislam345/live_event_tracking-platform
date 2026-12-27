# All packages and the code. compose.yaml stops here to run it in watch mode.
FROM node:22-alpine AS source
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
RUN --mount=type=cache,target=/root/.npm npm ci --workspace api
COPY apps/api apps/api

FROM source AS build
RUN npm run build --workspace api && npm prune --omit=dev --workspace api && mkdir -p apps/api/node_modules

FROM node:22-alpine
WORKDIR /repo/apps/api
ENV NODE_ENV=production
COPY --from=build /repo/node_modules /repo/node_modules
# npm keeps a package here when the root folder already has another version of it.
COPY --from=build /repo/apps/api/node_modules node_modules
COPY --from=build /repo/apps/api/package.json ./
COPY --from=build /repo/apps/api/dist dist
COPY apps/api/migrations migrations
COPY apps/api/venues venues
USER node
CMD ["node", "dist/main.js"]
