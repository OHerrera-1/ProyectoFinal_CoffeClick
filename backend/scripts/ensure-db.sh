#!/usr/bin/env bash
set -e

CONTAINER_NAME="CoffeClick"
VOLUME_NAME="coffeclick_pgdata"
DB_IMAGE="postgres:16-alpine"
DB_PORT="5433"
DB_USER="postgres"
DB_PASSWORD="postgres"
DB_NAME="coffeclick"

echo "Verificando Docker..."

if ! command -v docker >/dev/null 2>&1; then
  echo "ERROR: Docker no está instalado."
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "ERROR: Docker no está corriendo. Abre Docker Desktop."
  exit 1
fi

echo "OK: Docker disponible."

EXISTING=$(docker ps -a --filter "name=^/${CONTAINER_NAME}$" --format "{{.Names}}")

if [ -z "$EXISTING" ]; then
  echo "Contenedor '$CONTAINER_NAME' no existe. Creando base de datos en Docker..."
  docker run -d \
    --name "$CONTAINER_NAME" \
    --restart unless-stopped \
    -e POSTGRES_USER="$DB_USER" \
    -e POSTGRES_PASSWORD="$DB_PASSWORD" \
    -e POSTGRES_DB="$DB_NAME" \
    -p "${DB_PORT}:5432" \
    -v "${VOLUME_NAME}:/var/lib/postgresql/data" \
    --health-cmd="pg_isready -U $DB_USER -d $DB_NAME" \
    --health-interval=3s \
    --health-timeout=3s \
    --health-retries=15 \
    "$DB_IMAGE"
else
  RUNNING=$(docker ps --filter "name=^/${CONTAINER_NAME}$" --format "{{.Names}}")
  if [ -z "$RUNNING" ]; then
    echo "Contenedor '$CONTAINER_NAME' existe pero está detenido. Iniciando..."
    docker start "$CONTAINER_NAME" >/dev/null
  else
    echo "Contenedor '$CONTAINER_NAME' ya está corriendo."
  fi
fi

echo ""
echo "Esperando a que PostgreSQL esté listo..."

MAX=30
for i in $(seq 1 "$MAX"); do
  STATE=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$CONTAINER_NAME" 2>/dev/null || echo "unknown")
  if [ "$STATE" = "healthy" ] || [ "$STATE" = "running" ]; then
    if docker exec "$CONTAINER_NAME" pg_isready -U "$DB_USER" -d "$DB_NAME" >/dev/null 2>&1; then
      echo "OK: PostgreSQL está listo."
      exit 0
    fi
  fi
  echo "   [$i/$MAX] Estado: $STATE. Esperando 2s..."
  sleep 2
done

echo "ADVERTENCIA: PostgreSQL no reportó estar listo a tiempo."
exit 1
