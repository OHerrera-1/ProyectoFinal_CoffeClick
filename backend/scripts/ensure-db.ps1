$ErrorActionPreference = "Stop"

$CONTAINER_NAME = "CoffeClick"
$VOLUME_NAME = "coffeclick_pgdata"
$DB_IMAGE = "postgres:16-alpine"
$DB_PORT = "5433"
$DB_USER = "postgres"
$DB_PASSWORD = "postgres"
$DB_NAME = "coffeclick"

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

$existing = docker ps -a --filter "name=^/${CONTAINER_NAME}$" --format "{{.Names}}"

if ([string]::IsNullOrEmpty($existing)) {
    Write-Host "Contenedor '$CONTAINER_NAME' no existe. Creando base de datos en Docker..." -ForegroundColor Yellow
    docker run -d `
      --name $CONTAINER_NAME `
      --restart unless-stopped `
      -e POSTGRES_USER=$DB_USER `
      -e POSTGRES_PASSWORD=$DB_PASSWORD `
      -e POSTGRES_DB=$DB_NAME `
      -p "5433:5432" `
      -v "coffeclick_pgdata:/var/lib/postgresql/data" `
      --health-cmd="pg_isready -U $DB_USER -d $DB_NAME" `
      --health-interval=3s `
      --health-timeout=3s `
      --health-retries=15 `
      $DB_IMAGE

    if ($LASTEXITCODE -ne 0) {
        Write-Host "ERROR: No se pudo crear el contenedor '$CONTAINER_NAME'." -ForegroundColor Red
        exit 1
    }
} else {
    $running = docker ps --filter "name=^/${CONTAINER_NAME}$" --format "{{.Names}}"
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
