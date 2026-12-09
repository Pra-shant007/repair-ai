FROM node:24-bookworm-slim AS api-build
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci
COPY backend/tsconfig.json ./
COPY backend/src ./src
RUN npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim AS api
ENV NODE_ENV=production
WORKDIR /app/backend
COPY --from=api-build --chown=node:node /app/backend/node_modules ./node_modules
COPY --from=api-build --chown=node:node /app/backend/dist ./dist
USER node
EXPOSE 5000
CMD ["node", "dist/index.js"]

FROM node:24-bookworm-slim AS web-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
COPY backend/src/guides.json backend/src/catalog.ts backend/src/extendedGuides.ts ../backend/src/
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim AS web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
WORKDIR /app/frontend
COPY --from=web-build --chown=node:node /app/frontend ./
USER node
EXPOSE 3000
CMD ["node", "node_modules/next/dist/bin/next", "start", "--hostname", "0.0.0.0"]
