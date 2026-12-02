# Inventario de insumos · Clínica UCEBOL (con prácticas odontológicas)

## Planteamiento del problema

La clínica compra insumos médicos y odontológicos que se guardan en varios almacenes y salen cuando la responsable entrega lo que figura en la ficha pagada en caja. Sin un registro de entradas y salidas por lote, no se sabe qué hay en cada almacén, qué está por vencer ni dónde se fue cada insumo. Eso termina en insumos vencidos, compras de urgencia y diferencias que nadie puede explicar.

## Evidencia

- Flujo descrito por el Jefe de Sistemas (2026-11-28):
  - Cada compra se registra con sus detalles: nombre, fecha de vencimiento, fecha de compra, precio, etc.
  - Los insumos se reparten en hasta 3 almacenes, con 2 activos hoy.
  - La responsable del almacén saca los productos según la ficha emitida al pagar en caja, que se registra en otro sistema.
- El inventario solo lleva entradas y salidas; no vende (decisión, 2026-11-28).
- Volumen de productos, lotes y fichas por día, y la herramienta actual: **supuesto, validar en la fase 1**.

## Solución propuesta

Un sistema web de inventario con entradas por compra, registradas por lote con vencimiento y precio. Las salidas se registran contra el número de ficha de caja, y el sistema descuenta primero el lote que vence antes (FEFO). Habrá transferencias entre almacenes, alertas de vencimiento y de stock mínimo, y un kardex por producto y almacén. Se elige un sistema propio, y no el módulo de un ERP, porque la salida depende de una ficha de otro sistema y de la estructura de almacenes de la clínica, incluida odontología.

## Hipótesis clave

Creemos que registrar entradas por lote y salidas por ficha, con descuento automático del lote que vence antes, eliminará los insumos vencidos sin usar y las diferencias de stock.
Sabremos que acertamos cuando el conteo físico mensual coincida con el sistema en al menos el 98% de los productos.

## Lo que NO construimos

- Venta o cobro de insumos: la caja vive en otro sistema; aquí solo entra el número de ficha.
- Integración automática con el sistema de caja: no hay API conocida. Se registra la ficha a mano o con lector de código, si la ficha lo trae.
- Órdenes de compra a proveedores con aprobación: el MVP registra la compra ya hecha.

## Métricas de éxito

| Métrica | Meta | Cómo se mide |
|---|---|---|
| Coincidencia del conteo físico con el sistema | ≥ 98% de productos | Inventario mensual |
| Insumos vencidos sin usar | -80% en 6 meses | Reporte de vencidos |
| Tiempo para registrar una salida por ficha | < 30 segundos | Observación en el almacén |

## Preguntas abiertas

Respondidas por el Jefe de Sistemas el 2026-12-02:

- [x] ¿Qué datos trae la ficha de caja? **Número, fecha, paciente o estudiante, práctica o servicio y la lista de insumos con cantidades. No trae código de barras ni QR: el número se escribe a mano.**
- [x] ¿De quién son las prácticas odontológicas? **Solo de estudiantes de la carrera.** ¿Hay que reportar consumo? **Sí: por práctica o servicio, por docente y por materia.** Por eso la salida guarda práctica, docente y materia (catálogos simples), además de la persona que figura en la ficha.
- [x] ¿Quién registra las compras? **Ambos: la responsable de almacén y administración.**
- [x] ¿Cuáles son los 3 almacenes? **Insumos Planta Baja, Insumos 1er Piso y Almacén General.** El Almacén General se usa poco: arranca inactivo y se puede activar cuando haga falta.
- [x] ¿Hay insumos sin vencimiento o con número de serie? **Hay insumos sin vencimiento (instrumental). No hay control por número de serie.** Los lotes sin vencimiento salen después de los que vencen (FEFO con vencimiento nulo al final).
- [x] ¿Costo promedio o por lote? **Por lote**: cada lote vale su precio de compra y cada salida vale el precio de los lotes que descontó.

---

## Usuarios y contexto

**Usuario principal**
- **Quién**: la responsable de almacén.
- **Comportamiento actual**: entrega insumos según la ficha que le presentan (registro actual: TBD).
- **Detonante**: llega alguien con su ficha pagada, o llega una compra de insumos.
- **Estado de éxito**: registra la salida en segundos y el stock queda bien solo.

**Usuarios secundarios**
- Administración / Jefatura: registra compras, revisa reportes, vencimientos y valorización.
- Auditoría: solo lectura.

**Trabajo por hacer**
Cuando me presentan una ficha pagada, quiero entregar y registrar los insumos en segundos, para que el stock y el vencimiento de cada lote estén siempre al día.

**No usuarios**
Pacientes y estudiantes (no entran al sistema). Caja (opera en su propio sistema).

---

## Detalle de la solución

### Capacidades (MoSCoW)

| Prioridad | Capacidad | Justificación |
|---|---|---|
| Must | Catálogo de insumos (nombre, presentación, unidad, categoría médica u odontológica, stock mínimo) | Base de todo |
| Must | Almacenes (hasta 3, activables) | Estructura real de la clínica |
| Must | Entradas por compra: proveedor, fecha de compra, lote, vencimiento, cantidad, precio unitario, almacén | Pedido explícito |
| Must | Salidas por ficha: número de ficha, almacén, insumos y cantidades, descuento FEFO automático | Flujo real de entrega |
| Must | Kardex por producto y almacén, con stock por lote | Trazabilidad |
| Must | Alertas de vencimiento (30/60/90 días) y de stock mínimo | Evitar vencidos y faltantes |
| Should | Transferencias entre almacenes | Reparto de insumos |
| Should | Ajustes de inventario con motivo (merma, vencido, conteo) | Cuadrar el conteo físico |
| Should | Reportes descargables (Excel/PDF): existencias, movimientos, vencimientos, consumo por categoría | Control administrativo |
| Could | Lectura de código de barras del producto o de la ficha con la cámara | Rapidez |
| Won't | Venta y cobro | Lo hace otro sistema |

### Alcance del MVP

Catálogo, 2 almacenes activos (con soporte para 3), entradas por lote, salidas por ficha con FEFO, kardex y alertas de vencimiento y stock mínimo.

### Flujo de usuario

Llega la compra → se registra la entrada (lote, vencimiento, precio, almacén) → llega una persona con su ficha → la responsable busca la ficha, elige los insumos y cantidades → el sistema descuenta los lotes que vencen primero → queda en el kardex.

---

## Enfoque técnico

**Factibilidad**: ALTA. El consumo por orden de lote y los vencimientos ya están resueltos en `farmacia-ucebol` (FIFO de puntos), y se adaptan a FEFO.

**Notas de arquitectura**
- Stock por lote y almacén como tabla de existencias, más una bitácora inmutable de movimientos (kardex). El stock se deriva y se verifica contra la bitácora (ADR-0002).
- Las salidas toman el número de ficha como referencia externa única por almacén, para evitar entregar dos veces la misma ficha.
- Precios en centavos (Bs).

**Riesgos técnicos**

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Ficha registrada dos veces | M | Restricción única (ficha + almacén) y aviso |
| Salidas simultáneas del mismo lote | B | Transacción con descuento condicional de stock |
| Datos de la ficha desconocidos | A | Pregunta abierta, fase 1 |

---

## Fases de implementación

| # | Fase | Descripción | Estado | Paralelo | Depende | Plan PRP |
|---|---|---|---|---|---|---|
| 1 | Base y modelo | Stack, esquema de insumos, almacenes, lotes, movimientos, roles | complete | - | - | [fase-1](../plans/fase-1-base-y-modelo.plan.md) |
| 2 | Entradas | Registro de compras por lote | complete | - | 1 | [fase-2](../plans/fase-2-entradas.plan.md) |
| 3 | Salidas por ficha | Entrega con FEFO y kardex | complete | - | 2 | [fase-3](../plans/fase-3-salidas-por-ficha.plan.md) |
| 4 | Alertas y reportes | Vencimientos, stock mínimo, reportes Excel/PDF | complete | con 5 | 3 | [fase-4](../plans/fase-4-alertas-y-reportes.plan.md) |
| 5 | Transferencias y ajustes | Movimiento entre almacenes, conteo físico | complete | con 4 | 3 | [fase-5](../plans/fase-5-traslados-y-ajustes.plan.md) |

Resultado (2026-12-02): las cinco fases están en producción en https://ucebol-inventario-insumos.vercel.app. Criterios de éxito comprobados en el navegador contra Neon `dev`: una entrada aparece en las existencias del almacén correcto; una salida por ficha descontó primero el lote que vence antes (aunque llegó después); la ficha repetida se avisa y se bloquea en el mismo almacén; el reporte cuadra con el kardex (`pnpm db:verificar`: 0 diferencias); el conteo físico se registra con sus diferencias.

### Detalle de fases

**Fase 1: Base y modelo**: proyecto en local y en Vercel; esquema con pruebas de FEFO. Éxito: las pruebas de asignación por lote pasan.

**Fase 2: Entradas**: registro de compras con lote y vencimiento. Éxito: una compra aparece en las existencias del almacén correcto.

**Fase 3: Salidas por ficha**: entrega con FEFO. Éxito: una salida descuenta primero el lote que vence antes y no permite repetir la ficha.

**Fase 4: Alertas y reportes**: listado de vencimientos, stock mínimo y descargas. Éxito: el reporte de existencias cuadra con el kardex.

**Fase 5: Transferencias y ajustes**: traslados con trazabilidad y ajustes con motivo. Éxito: el conteo físico se registra y cuadra.

### Notas de paralelismo

Las fases 4 y 5 leen y escriben áreas distintas (reportes contra movimientos de ajuste y traslado), así que pueden ir en paralelo.

---

## Registro de decisiones

| Decisión | Elección | Alternativas | Justificación |
|---|---|---|---|
| Alcance | Solo entradas y salidas | Incluir ventas | Decisión del Jefe de Sistemas; la caja está en otro sistema |
| Odontología | Categoría dentro del mismo inventario | Sistema aparte | Decisión: un solo sistema de insumos con módulo odontológico |
| Orden de salida | FEFO (vence primero, sale primero) | FIFO | Reduce vencidos |
| Almacenes | Hasta 3, activables | Fijos | Hoy 2 activos, 1 reservado |
