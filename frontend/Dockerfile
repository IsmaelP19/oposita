FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Development: `docker compose up --build --watch` syncs the sources here.
FROM deps AS dev
ENV NG_CLI_ANALYTICS=false
COPY . .
CMD ["npm", "start", "--", "--host", "0.0.0.0"]

FROM dev AS build
RUN npm run build

# Nginx serves the compiled client and proxies /api.
FROM nginx:1.30-alpine AS runtime
COPY nginx/site.inc /etc/nginx/site.inc
COPY nginx/00-common.conf /etc/nginx/conf.d/00-common.conf
COPY nginx/http.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/oposita/browser /usr/share/nginx/html
HEALTHCHECK --interval=10s --timeout=3s --retries=5 \
  CMD wget -qO /dev/null http://127.0.0.1:8081/healthz || exit 1
