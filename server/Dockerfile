# ==============================================================================
# Stage 1: Install locked dependencies & generate Prisma Client
# ==============================================================================
FROM node:22-alpine AS deps
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci && npm cache clean --force

COPY prisma ./prisma/
RUN ./node_modules/.bin/prisma generate

# ==============================================================================
# Stage 2: Development target (optional: skaffold dev -p dev)
# ==============================================================================
FROM deps AS dev
WORKDIR /app
COPY --chown=node:node . .
ENV HOME=/tmp \
    CHECKPOINT_DISABLE=1 \
    PRISMA_HIDE_UPDATE_MESSAGE=1
USER node
EXPOSE 3000
CMD ["npm", "run", "dev"]

# ==============================================================================
# Stage 3: Compile TypeScript -> dist/
# ==============================================================================
FROM deps AS builder
WORKDIR /app
COPY tsconfig.json ./
COPY src ./src/
RUN npm run build

# ==============================================================================
# Stage 4: Hardened Production Runtime (Default)
# ==============================================================================
FROM node:22-alpine AS production
WORKDIR /app

ENV NODE_ENV=production \
    HOME=/tmp \
    CHECKPOINT_DISABLE=1 \
    PRISMA_HIDE_UPDATE_MESSAGE=1

COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./
COPY --chown=node:node prisma ./prisma/

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/users/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/index.js"]
