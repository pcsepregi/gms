# syntax=docker/dockerfile:1
# GMS konténer: többlépcsős build, amd64 és arm64 (NAS) alatt is ugyanígy működik.
# A natív modulok (better-sqlite3 forrásból, sharp előre fordított csomagból) mindkét architektúrán telepíthetők.

# A teljes (nem slim) kép tartalmazza a fordítóeszközöket (python3, make, g++), amelyekre a
# better-sqlite3 natív modul forráskódból fordításához van szükség. A runtime képbe nem kerül át.
FROM node:22-bookworm AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/server/package.json packages/server/
COPY packages/web/package.json packages/web/
RUN npm ci
COPY tsconfig.base.json ./
COPY packages ./packages
RUN npm run build \
 && npm prune --omit=dev \
 && rm -rf packages/*/src packages/*/test packages/web/node_modules/.vite

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production \
    GMS_HOST=0.0.0.0 \
    GMS_PORT=4747 \
    GMS_DATA_DIR=/data \
    GMS_BACKUP_DIR=/backup \
    TZ=Europe/Budapest
WORKDIR /app
# A node:22 kép beépített "node" felhasználóját (uid 1000) használjuk, nem root.
COPY --from=build --chown=node:node /app /app
RUN mkdir -p /data /backup && chown node:node /data /backup
USER node
VOLUME ["/data", "/backup"]
EXPOSE 4747
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.GMS_PORT||4747)+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "packages/server/dist/main.js"]
