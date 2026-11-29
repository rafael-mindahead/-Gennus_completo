# Gennus V1: build imutável da SPA + Laravel, sem MySQL dentro do container.
FROM node:22-bookworm-slim AS frontend-build
WORKDIR /build/frontend
RUN npm install --global npm@11
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM php:8.4-fpm-bookworm
ENV APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr \
    COMPOSER_ALLOW_SUPERUSER=1
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl nginx git unzip libicu-dev libzip-dev libonig-dev \
    && docker-php-ext-install -j2 pdo_mysql mbstring bcmath intl zip opcache \
    && rm -rf /var/lib/apt/lists/*
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
WORKDIR /var/www/backend
COPY backend/composer.json backend/composer.lock ./
RUN composer install --no-dev --prefer-dist --no-interaction --no-progress --no-scripts --optimize-autoloader
COPY backend/ ./
RUN composer dump-autoload --no-dev --optimize --no-scripts \
    && php artisan package:discover --ansi \
    && mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && chown -R www-data:www-data storage bootstrap/cache
COPY --from=frontend-build /build/frontend/dist/ /var/www/frontend/dist/
COPY infra/docker/production/nginx.conf /etc/nginx/conf.d/default.conf
COPY infra/docker/production/php.ini /usr/local/etc/php/conf.d/99-gennus.ini
COPY infra/docker/production/start.sh /usr/local/bin/gennus-start
RUN chmod 0755 /usr/local/bin/gennus-start \
    && rm -f /etc/nginx/sites-enabled/default \
    && nginx -t
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s \
  CMD curl --fail --silent --show-error http://127.0.0.1:8080/up > /dev/null || exit 1
ENTRYPOINT ["/usr/local/bin/gennus-start"]
