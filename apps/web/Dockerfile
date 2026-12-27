# All packages and the code. compose.yaml stops here to run it in watch mode.
FROM node:22-alpine AS source
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
RUN --mount=type=cache,target=/root/.npm npm ci --workspace web
COPY apps/web apps/web

FROM source AS build
# Next.js writes NEXT_PUBLIC_ values into the browser code at build time.
ARG NEXT_PUBLIC_API_URL
RUN npm run build --workspace web

FROM node:22-alpine
WORKDIR /repo
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static apps/web/.next/static
USER node
CMD ["node", "apps/web/server.js"]
