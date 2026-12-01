# Uso de inteligencia artificial en CoffeClick

El enunciado del proyecto pide **declarar todo uso de IA** y que **cada integrante comprenda las partes de la solución** que le tocan. Este documento junta esa información: hay una parte general del equipo y un espacio para cada integrante.

## Parte general del equipo

### Herramientas usadas

| Herramienta | Para qué se usó |
|---|---|
| Claude Code (Anthropic) | Revisar e integrar las ramas, corregir errores, implementar funciones, pruebas y borradores de documentación |
| ChatGPT (OpenAI) | Desarrollo del backend de Coffe Click, implementaciones de funciones y limpieza de errores logicos |

### Reglas que seguimos

- Ningún resultado de la IA se integró sin leerlo y probarlo.
- Los datos legales (IVA, ISSS, AFP, Renta) se compararon con fuentes oficiales.
- No se compartieron contraseñas reales ni datos personales con la herramienta.
- Cada módulo tiene un responsable que debe poder explicarlo en la defensa.



## Espacios individuales

### Backend

Anthropic, "Claude (claude.ai)," Asistente de inteligencia artificial,
    versión Sonnet, 2026. [En línea]. Disponible: https://claude.ai.
    Consultado el: nov. 2026.            Durante el ciclo de desarrollo del presente proyecto se hizo uso del asistente de inteligencia artificial generativa Claude, desarrollado por Anthropic, como herramienta complementaria de consulta y apoyo técnico. Su uso fue de carácter puntual y estuvo orientado principalmente a las siguientes situaciones: interpretación de mensajes de error en el entorno de Node.js y Express durante la configuración inicial del servidor; consultas sobre la sintaxis y el comportamiento de Sequelize ORM en la definición de modelos, asociaciones entre tablas y el manejo de transacciones atómicas; dudas sobre la correcta implementación del patrón REST y el uso adecuado de los códigos de estado HTTP en las respuestas de la API; y sugerencias generales para mejorar la organización y legibilidad del código en los módulos de backend.

Es importante señalar que el diseño completo de la arquitectura del sistema, la definición de los módulos de negocio, la lógica de cálculo de IVA conforme a la legislación salvadoreña, el sistema de recetas con descuento automático de inventario, el cálculo de planilla quincenal con deducciones de ISSS (3%), AFP (7.25%) y tablas de retención de Impuesto sobre la Renta vigentes, así como la estructura general de la base de datos, fueron definidos, comprendidos e implementados por los integrantes del equipo según los roles asignados.

> Declaramos que la información de esta sección es verídica y que comprendo el trabajo bajo mi responsabilidad.

---

### Frontend

[X] OpenAI, «ChatGPT», asistente de inteligencia artificial generativa. [En línea]. Disponible en https://chatgpt.com/. Consultado en nov. 2026.

Durante el desarrollo del frontend de CoffeClick se utilizó ChatGPT [X], asistente de inteligencia artificial generativa desarrollado por OpenAI, como herramienta de consulta y apoyo técnico. Se empleó para resolver dudas sobre React y JavaScript, generar y adaptar fragmentos de código, y revisar la comunicación entre las pantallas y la API. La asistencia se aplicó al manejo del catálogo y el carrito en el punto de venta, el historial y la anulación de facturas, los formularios de registro y edición de empleados, y la generación de planillas y consulta de boletas.

El código se adaptó a la estructura del proyecto y se incorporó en la rama feature/pos-ui. Los flujos principales se verificaron en un entorno local con el backend de la rama develop y una base de datos PostgreSQL. Las pruebas incluyeron el registro de una venta, la consulta y anulación de su factura, el registro y la edición de un empleado, y la generación de una planilla, la consulta de su boleta y el cambio de su estado a pagada.

> Declaramos que la información de esta sección es verídica y que comprendo el trabajo bajo mi responsabilidad.
