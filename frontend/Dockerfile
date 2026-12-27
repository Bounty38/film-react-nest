FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_API_URL=/api/afisha
ARG VITE_CDN_URL=/content/afisha
ENV VITE_API_URL=$VITE_API_URL \
    VITE_CDN_URL=$VITE_CDN_URL
RUN npm run build

# Финальный образ содержит только собранную статику. При старте он копирует её
# в volume, из которого её раздаёт nginx, и завершается.
FROM alpine:3.20 AS production
LABEL org.opencontainers.image.source="https://github.com/Bounty38/film-react-nest"
COPY --from=build /app/dist /app/dist
CMD ["sh", "-c", "cp -r /app/dist/. /usr/share/nginx/html/"]
