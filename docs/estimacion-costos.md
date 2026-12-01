# Estimación del precio del proyecto CoffeClick

> Documento de referencia para la defensa y el informe IEEE. Las tarifas son **supuestos**
> marcados como tales: verifíquenlos con fuentes citables (salarios publicados, cotizaciones
> de empresas locales) antes de incluirlos en el informe.

## 1. Tamaño real del sistema (medido sobre el código)

| Métrica | Cantidad |
|---|---|
| Líneas de código backend (sin líneas en blanco) | ~4,400 |
| Líneas de código frontend (JSX/JS) | ~4,300 |
| Líneas de estilos (CSS) | ~1,000 |
| Endpoints REST | 71 |
| Modelos / tablas | 20 |
| Pantallas | 14 |
| Roles con permisos distintos | 4 |

## 2. Esfuerzo por módulo

Estimación de horas para un equipo junior/semi-senior, incluyendo pruebas de cada módulo.

| Actividad / módulo | Horas |
|---|---:|
| Análisis de requisitos, modelo de datos y arquitectura | 50 |
| Base del backend (Express, Sequelize, manejo de errores, datos iniciales) | 40 |
| Autenticación, roles, bloqueo por intentos y bitácora de auditoría | 35 |
| Ventas y facturación: POS, IVA 13 %, FCF/CCF, correlativos, pagos mixtos, tarjeta con DUI, propinas | 70 |
| Inventario por recetas, reventa, alertas y mermas | 45 |
| Compras, proveedores, cuentas por pagar y alertas de costo | 50 |
| Caja: turnos, cierre ciego, cuadre por método, controles anti-robo | 40 |
| Recursos humanos y planilla (ISSS, AFP, Renta, aportes patronales) | 45 |
| Reportes de ganancias, gráficas y motor de recomendaciones | 60 |
| Diseño de interfaz, login, menú por rol | 40 |
| Pruebas integrales y corrección de errores | 50 |
| Documentación técnica y manual de usuario | 30 |
| Despliegue y configuración de servidor | 20 |
| Gestión del proyecto, reuniones y control de versiones (~10 %) | 55 |
| **Total** | **630 h** |

Comprobación cruzada: a un ritmo de 20–30 líneas de código probadas por hora, las ~9,700 líneas
equivalen a 320–480 h solo de programación; sumando análisis, pruebas, documentación y gestión
(+50–60 %) se llega a 500–750 h. Las 630 h caen dentro de ese rango.

## 3. Precio según escenario

| Escenario | Tarifa por hora (supuesto) | Precio sin IVA | Con IVA 13 % |
|---|---:|---:|---:|
| A. Costo interno (equipo junior con cargas patronales) | $6 | $3,780 | — (costo, no precio de venta) |
| B. Empresa de software pequeña en El Salvador | $15–20 | $9,450–12,600 | $10,680–14,240 |
| C. Agencia regional | $30 | $18,900 | $21,360 |

**Precio recomendado para presentar: $11,000 + IVA = $12,430**, escenario B, con forma de pago
40 % al firmar, 40 % al entregar el sistema funcionando y 20 % después de un mes en producción.

El margen del escenario B sobre el costo del escenario A cubre riesgos, garantía de corrección de
errores (3 meses) y la utilidad del proveedor del software.

## 4. Costos recurrentes de operación (anuales, supuestos)

| Concepto | Costo anual aproximado |
|---|---:|
| Servidor virtual (VPS 2 GB) con Nginx + Node.js | $72–144 |
| PostgreSQL (en el mismo VPS) con respaldos diarios | $0–60 |
| Dominio `.com` | ~$12 |
| Certificado SSL (Let's Encrypt) | $0 |
| Mantenimiento y soporte (15–20 % del desarrollo) | $1,650–2,200 |
| **Total anual** | **~$1,750–2,400** |

## 5. Alternativa: modelo de suscripción (SaaS)

En lugar de venta única, el sistema podría ofrecerse como servicio mensual por sucursal
(por ejemplo $49–79 al mes). Con 3 sucursales a $59, el cliente pagaría ~$2,100 al año y el
desarrollo se recuperaría en unos 5 años con un solo cliente, o antes con varios.

## 6. Valor para el negocio (justificación del precio)

Con los datos de demostración, el módulo de recomendaciones estima mejoras de ganancia de
**~$230 al mes** (ajuste de precios de bajo margen, cambio de proveedor de leche y control de
faltantes de caja). A ese ritmo, el sistema se pagaría en unos 4 años solo con esas mejoras, sin
contar el ahorro de tiempo en planillas, cierres de caja y control de inventario. En un negocio
real con más volumen, el retorno sería proporcionalmente más rápido.
