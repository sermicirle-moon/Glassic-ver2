# ==============================================================================
# Stage 1: Install locked dependencies
# ==============================================================================
FROM node:22-alpine AS deps
WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci && npm cache clean --force

# ==============================================================================
# Stage 2: Development target (optional: skaffold dev -p dev)
# ==============================================================================
FROM deps AS dev
WORKDIR /app
COPY --chown=node:node . .
RUN mkdir -p /app/.next && chown -R node:node /app/.next
ENV HOME=/tmp \
    NEXT_TELEMETRY_DISABLED=1
USER node
EXPOSE 3000
CMD ["npm", "run", "dev"]

# ==============================================================================
# Stage 3: Build Next.js standalone bundle
# ==============================================================================
FROM deps AS builder
WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1
COPY next.config.mjs ./
COPY src ./src/
RUN npm run build

# ==============================================================================
# Stage 4: Hardened Production Runtime (Default)
# ==============================================================================
FROM node:22-alpine AS production
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    HOME=/tmp

COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
RUN mkdir -p /app/.next/cache && chown -R node:node /app/.next/cache

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
