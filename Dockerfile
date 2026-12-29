# syntax=docker/dockerfile:1
FROM --platform=$BUILDPLATFORM node:26-alpine AS build
ARG BASE_PATH=/styleomatic/
WORKDIR /app
COPY package.json package-lock.json ./
COPY feedback/package.json feedback/
COPY accounts/package.json accounts/
RUN npm ci
COPY . .
RUN BASE_PATH="$BASE_PATH" npm run build \
 && mkdir -p "/out/www$BASE_PATH" \
 && cp -r dist/. "/out/www$BASE_PATH" \
 && sed "s|__BASE__|$BASE_PATH|g" docker/nginx.conf > /out/nginx.conf

# The small service behind the feedback form: docker build --target feedback
FROM node:26-alpine AS feedback
WORKDIR /app
COPY package.json package-lock.json ./
COPY feedback/package.json feedback/
COPY accounts/package.json accounts/
# npm is only needed here. Without it the image has less that can go out of date.
RUN apk upgrade --no-cache \
 && npm ci --omit=dev --workspace feedback \
 && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /root/.npm
COPY feedback/*.ts feedback/
USER node
WORKDIR /app/feedback
EXPOSE 8081
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1:8081/ || exit 1
CMD ["node", "server.ts"]

# The service behind accounts: docker build --target accounts
FROM node:26-alpine AS accounts
WORKDIR /app
COPY package.json package-lock.json ./
COPY feedback/package.json feedback/
COPY accounts/package.json accounts/
RUN apk upgrade --no-cache \
 && npm ci --omit=dev --workspace accounts \
 && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /root/.npm \
 && mkdir /data && chown node:node /data
COPY feedback/*.ts feedback/
COPY accounts/*.ts accounts/
# The rules for looks and drawings are the same as in the app.
COPY src/domain/ src/domain/
COPY src/own/file-type.ts src/own/pixels.ts src/own/
USER node
VOLUME /data
WORKDIR /app/accounts
EXPOSE 8082
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1:8082/ || exit 1
CMD ["node", "server.ts"]

FROM nginxinc/nginx-unprivileged:1.31-alpine-slim AS app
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
