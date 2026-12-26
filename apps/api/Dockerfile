FROM node:22-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
RUN --mount=type=cache,target=/root/.npm npm ci --workspace api
COPY apps/api apps/api
RUN npm run build --workspace api && npm prune --omit=dev --workspace api

FROM node:22-alpine
WORKDIR /repo/apps/api
ENV NODE_ENV=production
COPY --from=build /repo/node_modules /repo/node_modules
COPY --from=build /repo/apps/api/package.json ./
COPY --from=build /repo/apps/api/dist dist
COPY apps/api/migrations migrations
COPY apps/api/venues venues
USER node
CMD ["node", "dist/main.js"]
