FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && find dist -name '*.map' -delete

FROM node:22-alpine AS production
LABEL org.opencontainers.image.source="https://github.com/Bounty38/film-react-nest"
ENV NODE_ENV=production
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY --from=build /app/public ./public
EXPOSE 3000
USER node
CMD ["node", "dist/main"]
