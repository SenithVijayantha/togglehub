FROM node:22-alpine AS base
WORKDIR /app
COPY package.json package-lock.json ./

FROM base AS dependencies
RUN npm ci

FROM dependencies AS build
COPY tsconfig*.json ./
COPY src ./src
RUN npm run build

FROM dependencies AS migrate
COPY drizzle.config.ts ./
COPY drizzle ./drizzle
COPY src/config/database-url.ts ./src/config/
COPY src/db/schema ./src/db/schema
USER node
CMD ["npm", "run", "db:migrate"]

FROM base AS production-dependencies
RUN npm ci --omit=dev

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=production-dependencies /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]
