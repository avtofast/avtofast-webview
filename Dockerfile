# Learner app (app.avtofast.uz): Next.js standalone server on port 3000.
# NEXT_PUBLIC_API_URL is inlined at build time.

FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:24-alpine AS build
WORKDIR /app
ARG NEXT_PUBLIC_API_URL=https://api.avtofast.uz/v1
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# The newest Telegram script; the copy in public/ stays when it cannot be had.
RUN wget -q -T 20 -O /tmp/telegram-web-app.js https://telegram.org/js/telegram-web-app.js \
    && grep -q 'window.Telegram.WebApp = ' /tmp/telegram-web-app.js \
    && node --check /tmp/telegram-web-app.js \
    && cp /tmp/telegram-web-app.js public/telegram-web-app.js \
    || echo "telegram.org did not answer: keeping the copy in public/"
RUN npm run build

FROM node:24-alpine AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/ >/dev/null || exit 1
CMD ["node", "server.js"]
