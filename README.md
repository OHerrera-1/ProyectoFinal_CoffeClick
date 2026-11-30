# CoffeClick — ERP y POS para cafetería de especialidad

Proyecto de cátedra de Programación Web (Ciclo 02-2026), **Caso de negocio 1: ERP y POS para "Restaurante Orígenes SV"**.

Sistema web para gestionar ventas, facturación (FCF / CCF con 13 % de IVA), propinas, inventario por recetas, compras a proveedores, caja por turnos con controles anti-robo, planilla quincenal con las deducciones legales de El Salvador y reportes de ganancias con recomendaciones.

## Tecnologías

| Capa | Tecnología |
|---|---|
| Backend | Node.js, Express 4, Sequelize 6 (ORM), JSON Web Tokens |
| Base de datos | PostgreSQL |
| Frontend | React 18, Vite 6, React Router 6, Reactstrap 9 + Bootstrap 5, Recharts, lucide-react |
| Calidad | ESLint 9 (frontend y backend) |

## Estructura

```
docker-compose.yml          # PostgreSQL 16 en Docker
backend/
  server.js                 # arranque de Express, rutas públicas y protegidas
  scripts/start.js          # levanta PostgreSQL en Docker y luego el servidor
  src/config/database.js    # conexión Sequelize
  src/models/               # modelos y relaciones (index.js)
  src/controllers/          # lógica de negocio por módulo
  src/routes/               # endpoints REST con permisos por rol
  src/middlewares/          # autenticación JWT, autorización por rol, manejo de errores
  src/utils/                # IVA, correlativos, nómina, validaciones (DUI/NIT/NRC/tarjeta),
                            #   contraseñas (scrypt), bitácora, ajustes de stock
  src/seeders/seed.js       # catálogo, usuarios y 30 días de historial de demostración
frontend/
  src/pages/                # Dashboard, Ventas (POS), Caja, Facturas, Clientes, Inventario,
                            #   Productos, Compras, Empleados, Nómina, Reportes, Auditoría, Usuarios
  src/components/           # Layout (menú por rol), ProtectedRoute, Logo
  src/context/              # AuthContext (sesión real) y CajaContext (turno del usuario)
  src/services/api.js       # cliente HTTP central: token, async/await, manejo de errores
  src/hooks/useApi.js       # hook personalizado para cargar datos de la API
  src/utils/                # iva.js (igual que el backend) y validaciones.js
docs/
  estimacion-costos.md      # precio estimado del proyecto
```

## Instalación (cualquier equipo)

Requisitos: Node.js 18 o superior y **Docker Desktop abierto** (la base de datos PostgreSQL corre en un contenedor; no hace falta instalar PostgreSQL).

1. Backend (la primera vez):

   ```powershell
   cd backend
   npm install
   copy .env.example .env      # cambiar JWT_SECRET; los datos de BD ya coinciden con Docker
   npm run db:up               # crea/inicia el contenedor "CoffeClick" con PostgreSQL
   npm run seed                # crea las tablas y carga datos de demostración (BORRA lo existente)
   npm run dev                 # levanta la BD (si no está) y el servidor en http://localhost:3000
   ```

   Las siguientes veces basta con `npm run dev`. Otros comandos: `npm run db:down` (detener la BD) y `npm run db:logs`.
   Si prefieren un PostgreSQL instalado localmente, creen la base y pongan sus credenciales en `.env`; en ese caso arranquen con `node server.js`.

2. Base de datos:

   - El contenedor guarda los datos en el volumen `coffeclick_pgdata`, así que sobreviven a reinicios.
   - `npm run seed` se puede repetir cuando quieran volver a los datos de demostración.

3. Frontend (en otra terminal):

   ```powershell
   cd frontend
   npm install
   npm run dev                 # http://localhost:5173
   ```

   Si el backend corre en otra URL, crear `frontend/.env` con `VITE_API_URL=http://host:puerto/api`.

4. Revisión de calidad (debe terminar sin errores):

   ```powershell
   cd backend;  npm run lint
   cd frontend; npm run lint; npm run build
   ```

> Si ya tenían una base de datos de una versión anterior, vuelvan a ejecutar `npm run seed`: se agregaron tablas y columnas.

### Usuarios de demostración

| Rol | Correo | Contraseña | Puede |
|---|---|---|---|
| Administrador | admin@coffeclick.sv | Admin2026 | Todo; anular facturas; gestionar usuarios |
| Propietario | propietario@coffeclick.sv | Dueno2026 | Ganancias, recomendaciones, auditoría, compras y nómina (solo lectura) |
| Cajero | cajero@coffeclick.sv | Cajero2026 | POS, su propio turno de caja, sus facturas, clientes |
| Cajero | cajera2@coffeclick.sv | Cajero2026 | Igual que el anterior (otra cajera) |
| Barista | barista@coffeclick.sv | Barista2026 | Inventario, mermas con motivo, recetas (lectura) |

Cambiar estas contraseñas antes de usar el sistema en un negocio real. El administrador puede crear más usuarios (por ejemplo, un contador con rol *propietario*) desde **Usuarios**.

### Datos de demostración (`npm run seed`)

- 20 insumos, **16 productos elaborados con receta** (entre ellos *Latte Grande* = 18 g café + 250 ml leche + 1 vaso 16 oz + 1 tapadera + 1 viñeta) y 4 de reventa.
- 3 clientes, 5 empleados (DUI con dígito verificador válido), 5 proveedores.
- **30 días de historial**: ~1,200 facturas con propinas y pagos en efectivo, tarjeta, Chivo y Bitcoin; turnos cerrados (una cajera con faltantes frecuentes); compras donde el café sube de precio y la leche es más barata con otro proveedor; dos planillas; mermas.

El generador usa una semilla fija, así que todos obtienen los mismos datos. Todos los nombres y documentos son ficticios.

## Seguridad y controles anti-robo

| Riesgo | Control |
|---|---|
| Alguien entra como otro usuario o elige un rol | Login con contraseña (hash `scrypt`), token JWT; el rol lo asigna el servidor |
| Adivinar contraseñas | Bloqueo de 15 min tras 5 intentos fallidos, registrado en bitácora |
| Ver ganancias sin permiso | `/api/reportes` solo para propietario y administrador (verificado en el backend) |
| Cajero cobra a nombre de otro | El cajero se toma del token, no de la petición; cada cajero solo ve y cierra **su** turno |
| Sacar el sobrante de caja | **Cierre ciego**: el cajero no ve el efectivo esperado hasta cerrar |
| Cobrar en efectivo y registrar como tarjeta | Tarjeta, Chivo y Bitcoin exigen código de autorización / ID de transacción, que no puede repetirse |
| Anular una venta y quedarse el dinero | Solo el administrador anula, con motivo obligatorio, y nunca si el turno ya se cerró |
| Retiros de caja | Tope para el cajero (`CAJA_LIMITE_EGRESO`, $25 por defecto) y nunca más del efectivo disponible |
| Cambiar precios en el POS | El precio siempre sale de la base de datos |
| "Perder" inventario | Todo ajuste manual exige motivo, se valora al costo y aparece como merma en los reportes |
| Propinas infladas | Tope del 25 % del total |
| Rastreo | **Bitácora** de anulaciones, retiros, cierres con diferencia, mermas, cambios de precio, accesos fallidos |

El reporte **Control de cajeros** marca el riesgo de cada cajero según faltantes, anulaciones y turnos con diferencia.

## Validaciones de documentos y tarjetas

- **DUI**: formato `00000000-0` y dígito verificador (pesos 9…2, módulo 10). Se valida en empleados y en el titular de la tarjeta.
- **NIT**: `0000-000000-000-0` o un DUI válido (homologación DUI-NIT). **NRC**: `123456-7`. Obligatorios y validados para emitir CCF y para proveedores.
- **Tarjeta**: algoritmo de Luhn, marca (Visa, Mastercard, Amex), vencimiento `MM/AA`, DUI del titular y código de autorización del POS. **Solo se guardan los últimos 4 dígitos y la marca**; nunca el número completo.

## Propinas

En el POS se elige 0 %, 5 %, 10 %, 15 % u otro monto, calculado sobre el consumo **sin IVA** (la propina no es venta gravada). Se cobra junto con la factura, aparece en el ticket, entra al cuadre de caja y el reporte de propinas sugiere un reparto en partes iguales entre baristas y cajeros.

## Ganancias y evaluación (rol propietario / administrador)

- **Estado de resultados**: ventas netas − costo de ventas (costo de receta congelado al momento de vender) − salarios − ISSS/AFP patronal − gastos de caja − mermas − faltantes.
- **IVA por pagar**: débito fiscal de ventas − crédito fiscal de compras.
- **Gráfica diaria** de ventas, costo y utilidad (con vista de tabla) y utilidad por producto.
- **Costos con proveedores**: gasto por proveedor y comparación de precios por insumo con el ahorro posible.
- **Recomendaciones automáticas** con impacto estimado: subir precios de bajo margen, cambiar de proveedor, revisar cajeros con faltantes, combos para subir el ticket, mermas altas, cuentas vencidas.
- Las compras avisan en el momento si un insumo sube más de 10 % y si otro proveedor lo vende más barato.

## Proveedores: baja y reactivación

Dar de baja un proveedor no borra su historial. Si se vuelve a registrar con el mismo NIT o nombre, el sistema **reactiva el mismo registro** (no crea duplicados). También hay un botón *Reactivar* al mostrar los proveedores dados de baja. No se puede dar de baja un proveedor con cuentas por pagar pendientes.

## API REST

Base: `/api`. Todas las respuestas son JSON; los errores tienen la forma `{ "error": "mensaje" }`. Salvo `POST /auth/login` y `GET /health`, todas las rutas requieren `Authorization: Bearer <token>`.

| Módulo | Endpoints principales |
|---|---|
| Autenticación | `POST /auth/login`, `GET /auth/me` |
| Facturación | `GET/POST /facturacion`, `GET /facturacion/:id`, `PATCH /facturacion/:id/anular` |
| Inventario | `/inventario/insumos[/:id]`, `PATCH .../ajustar-stock`, `/inventario/productos[/:id]`, `/inventario/productos/:id/receta`, `GET /inventario/alertas`, `GET /inventario/ajustes` |
| Clientes | `GET/POST /clientes`, `GET/PUT/DELETE /clientes/:id` |
| Compras | `GET/POST /compras`, `PATCH /compras/:id/anular`, `/compras/proveedores[/:id]`, `PATCH /compras/proveedores/:id/reactivar`, `/compras/cuentas-por-pagar`, `GET /compras/reporte/costos` |
| Caja | `POST /caja/turnos/abrir`, `GET /caja/turnos/abierto`, `GET /caja/turnos[/:id]`, `POST /caja/turnos/:id/movimientos`, `POST /caja/turnos/:id/cerrar` |
| Nómina | `/nomina/empleados`, `POST /nomina/calcular`, `GET/POST /nomina/planillas`, `GET /nomina/planillas/:id/boleta/:empleado_id`, `PATCH /nomina/planillas/:id/pagar\|anular` |
| Reportes | `GET /reportes/estado-resultados`, `/productos`, `/proveedores`, `/cajeros`, `/propinas`, `/recomendaciones` (`?desde=AAAA-MM-DD&hasta=`) |
| Usuarios | `GET/POST /usuarios`, `PATCH /usuarios/:id`, `GET /usuarios/bitacora` |

### Ejemplo: venta con propina y pago mixto

```json
POST /api/facturacion
Authorization: Bearer <token del cajero>
{
  "tipo": "FCF",
  "items": [{ "producto_id": 3, "cantidad": 2 }],
  "propina": 0.62,
  "pagos": [
    { "metodo": "efectivo", "monto": 5 },
    { "metodo": "tarjeta", "monto": 2.62, "referencia": "AUT48211",
      "tarjeta": { "numero": "4111111111111111", "vencimiento": "12/29", "titular_dui": "04567890-3" } }
  ]
}
```

La venta valida el stock de toda la orden, descuenta los insumos de cada receta, congela el costo de cada producto, genera el correlativo, calcula el IVA y registra los pagos en el turno abierto del cajero de la sesión. Si algo falla, la transacción se revierte completa.

## Flujo de uso

1. **Caja** (cajero) → abrir turno con el fondo inicial.
2. **Punto de venta** → agregar productos, elegir FCF o CCF, propina y pagos; cobrar e imprimir el ticket.
3. **Compras** (administrador) → registrar facturas de proveedores; suman inventario, actualizan costos y crean cuentas por pagar.
4. **Caja** → cerrar turno contando el efectivo (cierre ciego); el sistema registra faltantes o sobrantes.
5. **Nómina** → generar la planilla quincenal.
6. **Ganancias** (propietario) → revisar resultados, recomendaciones y control de cajeros; **Auditoría** para ver la bitácora.

## Reglas de negocio

- **IVA 13 %**: precios con IVA incluido. FCF: `subtotal = total / 1.13`. CCF: detalle sin IVA e IVA desglosado. Cálculos en centavos enteros.
- **Recetas**: los productos elaborados descuentan insumos; los de reventa descuentan su propio stock y su costo viene de las compras (promedio ponderado).
- **Nómina quincenal**: ISSS 3 % (tope $1,000 mensual), AFP 7.25 %, Renta según la tabla quincenal vigente; aportes patronales ISSS 7.5 % y AFP 8.75 % como costo de la empresa.

## Precio estimado del proyecto

Ver [docs/estimacion-costos.md](docs/estimacion-costos.md): ~630 horas de esfuerzo; precio recomendado de **$11,000 + IVA** en el escenario de una empresa de software local.

## Equipo

| Integrante | Rol | Módulos |
|---|---|---|
| _(completar)_ | | |

## Uso de herramientas de IA

_(Según las indicaciones del proyecto, declarar aquí y en la bibliografía del documento IEEE qué herramientas de IA se usaron y en qué partes.)_
