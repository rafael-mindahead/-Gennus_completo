#!/bin/sh
set -eu

if [ -z "${APP_KEY:-}" ]; then
  echo >&2 "FATAL: APP_KEY deve ser configurado como segredo persistente da Azure."
  exit 1
fi
if [ "${APP_DEBUG:-false}" = "true" ]; then
  echo >&2 "FATAL: APP_DEBUG=true não é permitido nesta imagem de produção."
  exit 1
fi

mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache
chown -R www-data:www-data storage bootstrap/cache

# Nunca gerar APP_KEY ou executar migrações automaticamente a cada reinício.
php artisan config:cache --no-ansi > /dev/null
php-fpm -D

# V1 com uma única réplica: agenda para expirar snapshots após 48h.
# Para mais réplicas, mover para Azure Container Apps Jobs sem alterar o Worker Go.
if [ "${GENNUS_SCHEDULER:-false}" = "true" ]; then
  php artisan schedule:work --no-ansi &
fi

exec nginx -g 'daemon off;'
