# ADR-0003: Un lote por línea de compra, valorización por lote y datos de la ficha

**Date**: 2026-12-02
**Status**: accepted (complementa ADR-0002)
**Deciders**: Andrés Caero (Jefe de Sistemas), Claude

## Context

Las preguntas abiertas del PRD se respondieron el 2026-12-02. El inventario se valoriza por lote, no a costo promedio. Hay instrumental que no vence, pero ningún insumo se controla por número de serie. La ficha de caja trae número, fecha, paciente o estudiante, práctica e insumos, y no trae código de barras. Las prácticas odontológicas son de estudiantes, y hay que reportar el consumo por práctica, docente y materia.

## Decision

- **Un lote por línea de compra.** Cada línea de entrada crea su propio `Lot`, con su número de lote del fabricante, su vencimiento y su costo unitario. Si el mismo número de lote llega en dos compras con precios distintos, son dos lotes. Así cada existencia conserva su costo exacto.
- **Valorización por lote.** El valor de las existencias es la suma de cantidad × costo de cada lote. Una salida vale lo que costaron los lotes que descontó (FEFO), y ese costo queda en cada movimiento del kardex.
- **Insumos sin vencimiento.** Un insumo marcado "no vence" guarda lotes con vencimiento nulo, que salen después de los que vencen (FEFO con vencidos al final). Los lotes vencidos no se entregan ni se trasladan: se dan de baja con un ajuste.
- **Datos de la salida.** La salida guarda el número de la ficha normalizado, su fecha, si es de estudiante o paciente, el nombre que figura en ella y, de forma opcional, la práctica, el docente y la materia de catálogos simples. La ficha se escribe a mano.
- **Ficha en dos almacenes.** En el mismo almacén, una ficha repetida se bloquea (índice único). Si la ficha ya figura en otro almacén, solo se avisa, porque una misma ficha puede incluir insumos de los dos pisos.

## Alternatives Considered

### Alternative 1: Costo promedio ponderado por insumo
- **Pros**: un solo costo por insumo, cálculo conocido.
- **Cons**: pierde el costo real del lote que salió; no coincide con la respuesta del Jefe de Sistemas.
- **Why not**: se pidió valorizar por lote.

### Alternative 2: Lote único por (insumo, número de lote)
- **Pros**: menos filas si el mismo lote llega dos veces.
- **Cons**: obliga a mezclar costos de compras distintas en un mismo lote.
- **Why not**: rompe la valorización por lote.

## Consequences

### Positive
- El valor de las existencias y de cada salida es exacto y se explica desde el kardex.
- El consumo se puede reportar por práctica, docente, materia, categoría e insumo.

### Negative
- Más filas de `Lot` si el mismo lote del fabricante llega varias veces.

### Risks
- Si se elige mal el catálogo de práctica, docente o materia, el reporte de consumo sale mal. Como son opcionales, las salidas sin estos datos aparecen como "Sin práctica", "Sin docente" o "Sin materia".
