const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
// Carga backend/.env para que el contenedor de Docker use las mismas credenciales que el servidor
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const isWindows = process.platform === 'win32';
const isDev = process.argv.includes('--dev');
const onlyDb = process.argv.includes('--only-db');
const SCRIPTS_DIR = __dirname;

const DB_IMAGE = 'postgres:16-alpine';
const CONTAINER_NAME = 'CoffeClick';
const VOLUME_NAME = 'coffeclick_pgdata';
const DB_PORT = process.env.DB_PORT || '5432';
const DB_USER = process.env.DB_USER || 'postgres';
const DB_PASSWORD = process.env.DB_PASSWORD || 'postgres';
const DB_NAME = process.env.DB_NAME || 'coffeclick';

const ensureDockerConfig = () => {
  const dockerConfigDir = path.join(SCRIPTS_DIR, '.docker-config');
  fs.mkdirSync(dockerConfigDir, { recursive: true });
  const configFile = path.join(dockerConfigDir, 'config.json');
  if (!fs.existsSync(configFile)) {
    fs.writeFileSync(configFile, '{"auths":{}}', 'utf8');
  }
  process.env.DOCKER_CONFIG = dockerConfigDir;
};

const PS1_CONTENT = `$ErrorActionPreference = "Stop"

$CONTAINER_NAME = "${CONTAINER_NAME}"
$VOLUME_NAME = "${VOLUME_NAME}"
$DB_IMAGE = "${DB_IMAGE}"
$DB_PORT = "${DB_PORT}"
$DB_USER = "${DB_USER}"
$DB_PASSWORD = "${DB_PASSWORD}"
$DB_NAME = "${DB_NAME}"

Write-Host "Verificando Docker..." -ForegroundColor Cyan

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Host "ERROR: Docker no está instalado." -ForegroundColor Red
    exit 1
}

docker info *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Docker está instalado pero no está corriendo." -ForegroundColor Red
    Write-Host "Abre Docker Desktop y vuelve a intentarlo."
    exit 1
}

Write-Host "OK: Docker disponible." -ForegroundColor Green

$existing = docker ps -a --filter "name=^/\${CONTAINER_NAME}$" --format "{{.Names}}"

if ([string]::IsNullOrEmpty($existing)) {
    Write-Host "Contenedor '$CONTAINER_NAME' no existe. Creando base de datos en Docker..." -ForegroundColor Yellow
    docker run -d \`
      --name $CONTAINER_NAME \`
      --restart unless-stopped \`
      -e POSTGRES_USER=$DB_USER \`
      -e POSTGRES_PASSWORD=$DB_PASSWORD \`
      -e POSTGRES_DB=$DB_NAME \`
      -p "${DB_PORT}:5432" \`
      -v "${VOLUME_NAME}:/var/lib/postgresql/data" \`
      --health-cmd="pg_isready -U $DB_USER -d $DB_NAME" \`
      --health-interval=3s \`
      --health-timeout=3s \`
      --health-retries=15 \`
      $DB_IMAGE

    if ($LASTEXITCODE -ne 0) {
        Write-Host "ERROR: No se pudo crear el contenedor '$CONTAINER_NAME'." -ForegroundColor Red
        exit 1
    }
} else {
    $running = docker ps --filter "name=^/\${CONTAINER_NAME}$" --format "{{.Names}}"
    if ([string]::IsNullOrEmpty($running)) {
        Write-Host "Contenedor '$CONTAINER_NAME' existe pero está detenido. Iniciando..." -ForegroundColor Yellow
        docker start $CONTAINER_NAME | Out-Null
    } else {
        Write-Host "Contenedor '$CONTAINER_NAME' ya está corriendo." -ForegroundColor Green
    }
}

Write-Host ""
Write-Host "Esperando a que PostgreSQL esté listo..." -ForegroundColor Cyan

$maxIntentos = 30
for ($i = 1; $i -le $maxIntentos; $i++) {
    $state = docker inspect -f "{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}" $CONTAINER_NAME 2>$null
    if ($state -eq "healthy" -or $state -eq "running") {
        $ready = docker exec $CONTAINER_NAME pg_isready -U $DB_USER -d $DB_NAME 2>$null
        if ($LASTEXITCODE -eq 0) {
            Write-Host "OK: PostgreSQL está listo ($ready)." -ForegroundColor Green
            exit 0
        }
    }
    Write-Host "   [$i/$maxIntentos] Estado: $state. Esperando 2s..."
    Start-Sleep -Seconds 2
}

Write-Host "ADVERTENCIA: PostgreSQL no reportó estar listo a tiempo." -ForegroundColor Yellow
exit 1
`;

const SH_CONTENT = `#!/usr/bin/env bash
set -e

CONTAINER_NAME="${CONTAINER_NAME}"
VOLUME_NAME="${VOLUME_NAME}"
DB_IMAGE="${DB_IMAGE}"
DB_PORT="${DB_PORT}"
DB_USER="${DB_USER}"
DB_PASSWORD="${DB_PASSWORD}"
DB_NAME="${DB_NAME}"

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

EXISTING=$(docker ps -a --filter "name=^/\${CONTAINER_NAME}$" --format "{{.Names}}")

if [ -z "$EXISTING" ]; then
  echo "Contenedor '$CONTAINER_NAME' no existe. Creando base de datos en Docker..."
  docker run -d \\
    --name "$CONTAINER_NAME" \\
    --restart unless-stopped \\
    -e POSTGRES_USER="$DB_USER" \\
    -e POSTGRES_PASSWORD="$DB_PASSWORD" \\
    -e POSTGRES_DB="$DB_NAME" \\
    -p "\${DB_PORT}:5432" \\
    -v "\${VOLUME_NAME}:/var/lib/postgresql/data" \\
    --health-cmd="pg_isready -U $DB_USER -d $DB_NAME" \\
    --health-interval=3s \\
    --health-timeout=3s \\
    --health-retries=15 \\
    "$DB_IMAGE"
else
  RUNNING=$(docker ps --filter "name=^/\${CONTAINER_NAME}$" --format "{{.Names}}")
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
`;

const ensureScripts = () => {
  const ps1 = path.join(SCRIPTS_DIR, 'ensure-db.ps1');
  const sh = path.join(SCRIPTS_DIR, 'ensure-db.sh');

  fs.writeFileSync(ps1, PS1_CONTENT, 'utf8');
  console.log('⚙️  Actualizado: scripts/ensure-db.ps1');

  fs.writeFileSync(sh, SH_CONTENT, { mode: 0o755 });
  console.log('⚙️  Actualizado: scripts/ensure-db.sh');
};

console.log('');
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log('🚀 CoffeClick - Iniciando entorno');
console.log(`   Sistema: ${isWindows ? 'Windows' : 'macOS/Linux'}`);
console.log(`   Modo:    ${isDev ? 'desarrollo (nodemon)' : 'producción (node)'}`);
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log('');

ensureDockerConfig();
ensureScripts();

const runDbScript = () => {
  return new Promise((resolve, reject) => {
    let cmd, args;

    if (isWindows) {
      cmd = 'powershell';
      args = ['-ExecutionPolicy', 'Bypass', '-File', path.join(SCRIPTS_DIR, 'ensure-db.ps1')];
    } else {
      cmd = 'bash';
      args = [path.join(SCRIPTS_DIR, 'ensure-db.sh')];
    }

    const child = spawn(cmd, args, { stdio: 'inherit', shell: false });

    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`El script de BD terminó con código ${code}`));
    });

    child.on('error', (err) => reject(err));
  });
};

const runServer = () => {
  const cmd = isDev ? 'nodemon' : 'node';
  const args = ['server.js'];
  const child = spawn(cmd, args, { stdio: 'inherit', shell: isWindows });

  child.on('close', (code) => process.exit(code || 0));
  child.on('error', (err) => {
    console.error('❌ Error al arrancar el servidor:', err.message);
    process.exit(1);
  });
};

const main = async () => {
  try {
    await runDbScript();
    if (onlyDb) {
      console.log('');
      console.log('✅ Base de datos lista. Saliendo (--only-db).');
      process.exit(0);
    }
    runServer();
  } catch (err) {
    console.error('');
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

main();