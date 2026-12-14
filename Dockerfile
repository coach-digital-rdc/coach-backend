# Image of the API for the servers (Coolify, B32). The database is a separate service; the
# settings come from the environment variables (see .env.example), never from a .env file.

# 1. Compilation
FROM node:20-bookworm-slim AS build
WORKDIR /app
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --network-timeout 600000
COPY tsconfig.json ./
COPY src ./src
# tsc only emits the .ts files: the data files of the seeds are copied next to the scripts
RUN yarn build \
 && cp src/database/seeds/*.json src/database/seeds/*.csv src/database/seeds/*.sql build/database/seeds/

# 2. Production dependencies only
FROM node:20-bookworm-slim AS deps
WORKDIR /app
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --production --network-timeout 600000 && yarn cache clean

# 3. Image run by the server
FROM node:20-bookworm-slim
ENV NODE_ENV=production \
    PORT=3000 \
    TZ=Africa/Kinshasa
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/build ./build
COPY package.json docker-entrypoint.sh ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/app/version').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["sh", "docker-entrypoint.sh"]
