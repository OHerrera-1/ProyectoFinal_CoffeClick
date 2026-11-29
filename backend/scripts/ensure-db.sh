#!/usr/bin/env bash
set -e

CONTAINER_NAME="CoffeClick"

# El proyecto SIEMPRE se ejecuta desde backend/
# Por lo tanto, la raíz está un nivel arriba del cwd actual.
PROJECT_ROOT="$(cd "$(pwd)/.." && pwd)"
COMPOSE_FILE="$PROJECT_ROOT/docker-compose.yml"

echo "🔍 Verificando Docker..."

if ! command -v docker >/dev/null 2>&1; then
  echo ""
  echo "❌ ERROR: Docker no está instalado."
  echo "   Instálalo desde: https://www.docker.com/products/docker-desktop/"
  echo "   En macOS también puedes usar: brew install --cask docker"
  echo ""
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo ""
  echo "❌ ERROR: Docker está instalado pero no está corriendo."
  echo "   Abre Docker Desktop y vuelve a intentarlo."
  echo ""
  exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
  echo ""
  echo "❌ ERROR: 'docker compose' no está disponible."
  echo "   Actualiza Docker Desktop a la versión 20.10 o superior."
  echo ""
  exit 1
fi

if [ ! -f "$COMPOSE_FILE" ]; then
  echo ""
  echo "❌ ERROR: No se encontró docker-compose.yml en:"
  echo "   $COMPOSE_FILE"
  echo ""
  echo "   Asegúrate de ejecutar 'npm start' desde la carpeta backend/,"
  echo "   y que el docker-compose.yml esté en la raíz del proyecto."
  echo ""
  exit 1
fi

echo "✅ Docker está disponible."
echo "📁 Usando compose: $COMPOSE_FILE"

EXISTING=$(docker ps -a --filter "name=^/${CONTAINER_NAME}$" --format "{{.Names}}")

if [ -z "$EXISTING" ]; then
  echo "🐳 Contenedor '$CONTAINER_NAME' no existe. Creando..."
  docker compose -f "$COMPOSE_FILE" up -d
else
  RUNNING=$(docker ps --filter "name=^/${CONTAINER_NAME}$" --format "{{.Names}}")
  if [ -z "$RUNNING" ]; then
    echo "🐳 Contenedor '$CONTAINER_NAME' existe pero está detenido. Iniciando..."
    docker compose -f "$COMPOSE_FILE" up -d
  else
    echo "✅ Contenedor '$CONTAINER_NAME' ya está corriendo."
  fi
fi

echo ""
echo "⏳ Esperando a que PostgreSQL esté listo..."

MAX_INTENTOS=30
INTENTO=0
while [ $INTENTO -lt $MAX_INTENTOS ]; do
  STATE=$(docker inspect -f '{{.State.Health.Status}}' "$CONTAINER_NAME" 2>/dev/null || echo "unknown")
  if [ "$STATE" = "healthy" ]; then
    echo "✅ PostgreSQL está listo."
    exit 0
  fi
  INTENTO=$((INTENTO + 1))
  echo "   [$INTENTO/$MAX_INTENTOS] Estado: $STATE. Esperando 2s..."
  sleep 2
done

echo ""
echo "⚠️  PostgreSQL no reportó 'healthy' a tiempo."
echo "   Revisa los logs con: docker compose -f \"$COMPOSE_FILE\" logs postgres"
echo ""
exit 1
