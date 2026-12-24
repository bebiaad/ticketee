#!/usr/bin/env sh
set -eu

cd /var/www/html

# Ensure Laravel writable dirs exist when the bind mount replaces the image tree.
mkdir -p \
    storage/framework/{cache,sessions,views} \
    storage/logs \
    storage/app/public \
    bootstrap/cache
find storage bootstrap/cache -type d -exec chmod ug+rwx {} + 2>/dev/null || true

if [ ! -f vendor/autoload.php ]; then
    echo "Installing PHP dependencies (composer install)..."
    composer install --no-interaction --prefer-dist
fi

if [ ! -d node_modules ] || [ ! -e node_modules/.bin ]; then
    echo "Installing Node dependencies (npm install)..."
    # Matches repo .npmrc (ignore-scripts=true); Vite/optional native deps still resolve.
    npm install
fi

if [ ! -f .env ] && [ -f .env.example ]; then
    echo "No .env found — copying .env.example. Fill APP_KEY, DB_*, and SUPABASE_* before use."
    cp .env.example .env
fi

exec "$@"
