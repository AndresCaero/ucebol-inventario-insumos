# Plan: Fase 3 · Salidas por ficha (FEFO)

## Summary
La responsable registra la entrega según la ficha pagada en caja: número y fecha de la ficha, estudiante o paciente, práctica, docente y materia, e insumos con cantidades. El sistema descuenta los lotes que vencen primero (FEFO) dentro de una transacción con las existencias bloqueadas, escribe un movimiento `SALIDA` por lote y no permite registrar dos veces la misma ficha en el mismo almacén.

## User Story
Como responsable de almacén, cuando me presentan una ficha pagada quiero registrar la entrega en segundos y que el sistema me diga qué lotes entregar, para que el stock y los vencimientos queden al día y nadie retire dos veces con la misma ficha.

## Problem → Solution
Solo entradas → salidas por ficha con FEFO, aviso de ficha repetida y kardex por insumo y almacén.

## Metadata
- **Complexity**: Large
- **Source PRD**: `.claude/PRPs/prds/ucebol-inventario-insumos.prd.md`
- **PRD Phase**: 3 · Salidas por ficha
- **Estimated Files**: 12

---

## UX Design
```
/salidas/nueva
  Almacén [Planta Baja ▾]   N.º de ficha [4512] ← al salir del campo:
     ⚠ "La ficha 4512 ya se entregó en este almacén (S-18, 01/12/2026)"  (bloquea)
     ℹ "Esta ficha también figura en Insumos 1er Piso (S-9)"              (solo aviso)
  Fecha de ficha [ ]  Estudiante ◉ Paciente ○  Nombre [ ]
  Práctica [▾]  Docente [▾]  Materia [▾]
  Insumo [Resina A2 · hay 14 ▾]  Cantidad [2]   + Otro insumo
                                                  [Registrar salida]
/salidas/S-19 → "Entregue estos lotes": Lote B23 (vence 15/01/2027) × 2
/kardex?insumo=&almacen= → movimientos con saldo
```

## Mandatory Reading
| Priority | File | Lines | Why |
|---|---|---|---|
| P0 | `src/lib/inventario/fefo.ts` | all | `allocateLines`, `InventoryError` |
| P0 | `src/lib/inventario/service.ts` | all | Transacción y `TX_OPTIONS` |
| P0 | `../motores-ventas-compras/src/lib/operations/service.ts` | 329-337, 672-684 | `FOR UPDATE` + descuento condicional |

## Patterns to Mirror
- Bloqueo: `SELECT id FROM "Stock" WHERE "warehouseId" = … AND "supplyId" IN (…) FOR UPDATE` y `updateMany({ where: { quantity: { gte } } })` con `count === 0` → error.
- Ficha repetida: verificación dentro de la transacción + `P2002` del índice único `(warehouseId, ticketNumber)` traducido al mismo mensaje.

## Files to Change
| File | Action | Justification |
|---|---|---|
| `src/lib/inventario/salidas.ts` (+test) | CREATE | Costo por lote, fechas de ficha, avisos de ficha |
| `src/lib/inventario/kardex.ts` (+test) | CREATE | Saldo corrido del kardex y cuadre |
| `src/lib/inventario/service.ts` | UPDATE | `registerDispatch`, `findTicket` |
| `src/lib/queries.ts` | UPDATE | Lecturas de salidas, disponibles por almacén, kardex |
| `src/app/(app)/salidas/**` | CREATE | Lista, nueva, detalle, acciones |
| `src/app/(app)/kardex/page.tsx` | CREATE | Kardex por insumo y almacén |
| `prisma/seed-operaciones.ts` | UPDATE | Salidas de ejemplo |

## NOT Building
- Anular salidas (kardex inmutable: una devolución se registra como ajuste).
- Lectura de código de barras (la ficha no lo trae).

## Step-by-Step Tasks
1. **Reglas (TDD)** `salidas.ts`: `costLines(allocs, costOf)`; `assertTicketDates(ficha, entrega)`; `ticketWarning(existentes, almacén)`.
2. **Kardex (TDD)** `kardex.ts`: `withRunningBalance(movs)` y `reconcile(stock, kardex)` para verificar existencias contra el kardex.
3. **Servicio** `registerDispatch` y `findTicket`.
4. **Pantallas**: lista con filtro (fechas, almacén, ficha), formulario con aviso en vivo, detalle con lotes a entregar, kardex.

## Testing Strategy
| Test | Input | Expected Output | Edge Case? |
|---|---|---|---|
| Costo de una salida | 10 del lote A (Bs 2) + 5 del B (Bs 3) | 3.500 centavos | no |
| Ficha posterior a la entrega | ficha 03/12, entrega 02/12 | error | sí |
| Ficha repetida en el mismo almacén | existe S-18 en PB | `duplicate` = S-18 | sí |
| Ficha en otro almacén | existe en P1 | solo aviso | sí |
| Saldo corrido | +20, −5, −3 | 20, 15, 12 | no |
| Cuadre | stock 12 vs kardex 12 | sin diferencias | no |

## Validation Commands
```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```
Navegador: salida que cruza lotes (FEFO), repetir la ficha y ver el aviso.

## Acceptance Criteria
- [ ] Una salida descuenta primero el lote que vence antes (criterio del PRD).
- [ ] No permite repetir la ficha en el mismo almacén (criterio del PRD).

## Risks
| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Dos salidas simultáneas del mismo lote | B | A | `FOR UPDATE` + descuento condicional |
| Misma ficha registrada al mismo tiempo | B | M | Índice único + `P2002` traducido |
