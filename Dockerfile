# BIDAAYE — production image (API + built React client in one Node process)
# Build:  docker compose build      Run: docker compose up -d
FROM node:22-bookworm-slim AS base
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

# ── install all workspace deps (cached layer) ──
FROM base AS deps
COPY package.json package-lock.json ./
COPY server/package.json server/package.json
COPY client/package.json client/package.json
RUN npm ci --workspaces --include-workspace-root

# ── build server (prisma generate + tsc) and client (vite) ──
FROM deps AS build
COPY server server
COPY client client
RUN npm run build --workspace server && npm run build --workspace client

# ── production dependencies only ──
FROM base AS prod-deps
COPY package.json package-lock.json ./
COPY server/package.json server/package.json
COPY client/package.json client/package.json
RUN npm ci --workspace server --omit=dev --include-workspace-root

# ── runtime ──
FROM base AS runtime
ENV NODE_ENV=production \
    PORT=4000 \
    CLIENT_DIST=/app/client/dist \
    UPLOAD_DIR=/app/server/uploads
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/server/src/generated ./server/src/generated
COPY --from=build /app/server/prisma ./server/prisma
COPY --from=build /app/server/src ./server/src
COPY --from=build /app/server/package.json /app/server/prisma.config.ts ./server/
COPY --from=build /app/client/dist ./client/dist
COPY package.json ./
COPY deploy/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh \
    && mkdir -p /app/server/uploads/public /app/server/uploads/private \
    && chown -R node:node /app/server/uploads
USER node
WORKDIR /app/server
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "dist/index.js"]
