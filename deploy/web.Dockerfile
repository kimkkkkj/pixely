# 프론트를 /pixely 하위 경로용으로 빌드해서 Caddy 이미지에 넣는다 (빌드 context: 저장소 루트)
FROM node:20-alpine AS build
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
ARG BASE_PATH=/pixely
ENV VITE_BASE_PATH=${BASE_PATH}
RUN npm run build

FROM caddy:2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv/pixely
