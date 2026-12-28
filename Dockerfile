# syntax=docker/dockerfile:1
FROM --platform=$BUILDPLATFORM node:26-alpine AS build
ARG BASE_PATH=/styleomatic/
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN BASE_PATH="$BASE_PATH" npm run build \
 && mkdir -p "/out/www$BASE_PATH" \
 && cp -r dist/. "/out/www$BASE_PATH" \
 && sed "s|__BASE__|$BASE_PATH|g" docker/nginx.conf > /out/nginx.conf

FROM nginxinc/nginx-unprivileged:1.31-alpine-slim
# The base image can be weeks old, so fetch the security updates released since.
USER root
RUN apk upgrade --no-cache
USER 101
ARG VERSION=dev
ARG BASE_PATH=/styleomatic/
ENV HEALTH_URL=http://127.0.0.1:8080${BASE_PATH}healthz
LABEL org.opencontainers.image.title="styleomatic" \
      org.opencontainers.image.version="$VERSION"
COPY --from=build /out/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /out/www /srv/www
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- "$HEALTH_URL" || exit 1
