FROM node:24-alpine AS base
WORKDIR /app

FROM base AS deps
# The Prisma migration engine links against OpenSSL.
RUN apk add --no-cache openssl
COPY package.json package-lock.json ./
RUN npm ci

# Development: `docker compose up --build --watch` syncs the sources here.
FROM deps AS dev
COPY . .
RUN npm run db:generate
CMD ["npm", "run", "start:dev"]

FROM dev AS build
RUN npm run build

# One-shot job: applies pending migrations and creates the initial content.
FROM build AS migrate
CMD ["sh", "-c", "npm run db:deploy && npm run db:seed"]

FROM base AS prod-deps
COPY package.json package-lock.json ./
# The Prisma CLI is an optional peer of the client. Only the migrate job needs it.
RUN npm ci --omit=dev --omit=optional

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "dist/main.js"]
