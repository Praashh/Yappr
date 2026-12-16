#!/usr/bin/env bash
# Use this script to start a Docker container for a local development database

set -euo pipefail

if [ ! -f .env ]; then
  echo ".env file not found. Copy .env.example to .env and configure DATABASE_URL."
  exit 1
fi

# Import env variables from .env
set -a
# shellcheck disable=SC1091
source .env
set +a

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL is not set in .env"
  exit 1
fi

# Parse postgresql://user:password@host:port/db?params
DB_USER=$(echo "$DATABASE_URL" | sed -E 's#^[^:]+://([^:]+):.*#\1#')
DB_PASSWORD=$(echo "$DATABASE_URL" | awk -F':' '{print $3}' | awk -F'@' '{print $1}')
DB_PORT=$(echo "$DATABASE_URL" | awk -F':' '{print $4}' | awk -F'/' '{print $1}')
DB_NAME=$(echo "$DATABASE_URL" | awk -F'/' '{print $4}' | awk -F'?' '{print $1}')
DB_CONTAINER_NAME="$(echo "$DB_NAME" | tr '[:upper:]' '[:lower:]')-postgres"

if ! command -v docker >/dev/null 2>&1; then
  echo -e "Docker is not installed. Please install Docker Desktop and try again:\nhttps://docs.docker.com/get-docker/"
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "Docker daemon is not running. Please start Docker Desktop and try again."
  exit 1
fi

if [ "$(docker ps -q -f "name=^/${DB_CONTAINER_NAME}$")" ]; then
  echo "Database container '$DB_CONTAINER_NAME' is already running on port $DB_PORT"
  exit 0
fi

if [ "$(docker ps -aq -f "name=^/${DB_CONTAINER_NAME}$")" ]; then
  docker start "$DB_CONTAINER_NAME" >/dev/null
  echo "Existing database container '$DB_CONTAINER_NAME' started on port $DB_PORT"
  exit 0
fi

if command -v nc >/dev/null 2>&1; then
  if nc -z localhost "$DB_PORT" 2>/dev/null; then
    echo "Port $DB_PORT is already in use by another process."
    exit 1
  fi
fi

if [ "$DB_PASSWORD" = "password" ]; then
  echo "You are using the default database password"
  read -p "Should we generate a random password for you? [y/N]: " -r REPLY
  if ! [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "Please change the default password in the .env file and try again"
    exit 1
  fi
  DB_PASSWORD=$(openssl rand -base64 12 | tr '+/' '-_')
  if [[ "$(uname)" == "Darwin" ]]; then
    sed -i '' "s#:password@#:$DB_PASSWORD@#" .env
  else
    sed -i "s#:password@#:$DB_PASSWORD@#" .env
  fi
fi

docker run -d \
  --name "$DB_CONTAINER_NAME" \
  -e POSTGRES_USER="$DB_USER" \
  -e POSTGRES_PASSWORD="$DB_PASSWORD" \
  -e POSTGRES_DB="$DB_NAME" \
  -v "${DB_CONTAINER_NAME}-data:/var/lib/postgresql/data" \
  -p "${DB_PORT}:5432" \
  postgres:16-alpine >/dev/null

echo "Waiting for PostgreSQL to be ready..."
until docker exec "$DB_CONTAINER_NAME" pg_isready -U "$DB_USER" -d "$DB_NAME" >/dev/null 2>&1; do
  sleep 0.5
done

echo "Database container '$DB_CONTAINER_NAME' is running on port $DB_PORT"
