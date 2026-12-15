# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .

# Next.js embeds client environment variables and rewrites during the build.
# These values must not contain secrets.
ARG NEXT_PUBLIC_DAHAM_MODE=demo
ARG DAHAM_API_ORIGIN=
ENV NEXT_PUBLIC_DAHAM_MODE=${NEXT_PUBLIC_DAHAM_MODE} \
    DAHAM_API_ORIGIN=${DAHAM_API_ORIGIN}
RUN mkdir -p public && npm run build

FROM base AS runner
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000

COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
RUN mkdir -p .next/cache && chown -R node:node .next/cache

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD node -e "require('node:http').get({host:'127.0.0.1',port:process.env.PORT||3000,path:'/'},r=>{r.resume();process.exit(r.statusCode===200?0:1)}).on('error',()=>process.exit(1))"
CMD ["node", "server.js"]
