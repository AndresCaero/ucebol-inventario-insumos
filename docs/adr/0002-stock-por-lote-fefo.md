# ADR-0002: Stock por lote y almacén con salida FEFO y kardex inmutable

**Date**: 2026-11-28
**Status**: accepted
**Deciders**: Andrés Caero (Jefe de Sistemas), Claude

## Context

Los insumos entran por compra con lote, fecha de vencimiento y precio, y se reparten en hasta 3 almacenes (2 activos hoy). Salen cuando la responsable entrega lo que dice la ficha pagada en caja, que vive en otro sistema. Hay que evitar vencidos, poder explicar cualquier diferencia y no entregar dos veces la misma ficha.

## Decision

- Existencias por `(insumo, lote, almacén)` y una bitácora de movimientos de solo escritura (entrada, salida, transferencia, ajuste) como fuente de verdad.
- Las salidas asignan automáticamente desde el lote que vence primero (FEFO), con descuento condicional dentro de una transacción.
- La ficha de caja se guarda como referencia única por almacén.

## Alternatives Considered

### Alternative 1: Stock como un solo número por insumo
- **Pros**: simple.
- **Cons**: no sabe qué lote vence ni dónde está.
- **Why not**: el control por vencimiento es el objetivo principal.

### Alternative 2: FIFO por fecha de compra
- **Pros**: habitual en contabilidad.
- **Cons**: un lote comprado después puede vencer antes.
- **Why not**: FEFO reduce vencidos, que es la meta.

## Consequences

### Positive
- Trazabilidad completa por lote y conteo físico explicable.

### Negative
- Más tablas y la exigencia de transacciones correctas en salidas simultáneas.

### Risks
- Datos de la ficha todavía desconocidos: pregunta abierta en el PRD, a resolver en la fase 1.
