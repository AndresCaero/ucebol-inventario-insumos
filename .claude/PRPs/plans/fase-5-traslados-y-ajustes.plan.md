# Plan: Fase 5 · Traslados y ajustes

## Summary
Traslados entre almacenes (salen del origen los lotes que vencen primero y entran al destino con el mismo lote y costo) y ajustes de inventario con motivo: conteo físico, baja por vencimiento, merma u otro. El conteo físico compara lo contado con lo que dice el sistema, lote por lote, y deja registradas las diferencias en el kardex. Incluye la pantalla de almacenes (renombrar, activar), solo para Administración.

## User Story
Como responsable de almacén, quiero pasar insumos de un piso a otro y registrar el conteo físico, las bajas por vencimiento y las mermas, para que el sistema coincida con lo que hay en los estantes y cada diferencia quede explicada.

## Metadata
- **Complexity**: Large
- **Source PRD**: `.claude/PRPs/prds/ucebol-inventario-insumos.prd.md`
- **PRD Phase**: 5 · Transferencias y ajustes (en paralelo con 4)
- **Estimated Files**: 14

## UX Design
```
/traslados/nueva  Origen [PB ▾] → Destino [P1 ▾]  Insumo [▾ · hay 40] Cant [10]  [Registrar traslado]
/ajustes/nuevo?almacen=PB&motivo=CONTEO
   Lote        Vence       Sistema   Contado   Diferencia
   L2405       30/06/2027     20       [18]       −2
   ...                                  [Registrar conteo]
/ajustes/nuevo?motivo=VENCIDO  → solo lotes vencidos, contado = 0
/almacenes (Administración) → nombre, activo/inactivo
```

## Mandatory Reading
| Priority | File | Lines | Why |
|---|---|---|---|
| P0 | `src/lib/inventario/service.ts` | lockStocks, decrementStock | Bloqueo y descuento condicional |
| P0 | `src/lib/inventario/fefo.ts` | all | FEFO del traslado |

## Patterns to Mirror
- Misma transacción para existencias y kardex; `FOR UPDATE` antes de leer.
- Conteo: el formulario manda lo que el sistema decía al abrirlo; si cambió mientras se contaba, se rechaza y se vuelve a cargar.

## Files to Change
| File | Action | Justification |
|---|---|---|
| `src/lib/inventario/ajustes.ts` (+test) | CREATE | `buildAdjustment`, `assertTransfer` |
| `src/lib/inventario/service.ts` | UPDATE | `registerTransfer`, `registerAdjustment` |
| `src/lib/queries.ts` | UPDATE | Lecturas de traslados, ajustes y lotes por almacén |
| `src/app/(app)/traslados/**` | CREATE | Lista, nuevo, detalle |
| `src/app/(app)/ajustes/**` | CREATE | Lista, nuevo (conteo, vencidos, merma), detalle |
| `src/app/(app)/almacenes/**` | CREATE | Renombrar y activar (Administración) |
| `prisma/seed-operaciones.ts` | UPDATE | Un traslado y un conteo de ejemplo |

## NOT Building
- Aprobación del conteo por un segundo usuario.
- Crear un cuarto almacén (el PRD fija hasta 3).

## Step-by-Step Tasks
1. **Reglas (TDD)**: `buildAdjustment(lines, motivo)`: contado entero ≥ 0; `VENCIDO` y `MERMA` solo bajan; diferencia = contado − sistema; un conteo sin diferencias se registra igual (deja constancia); los demás motivos necesitan al menos un cambio. `assertTransfer(origen, destino)`.
2. **Servicio**: traslado con FEFO (sin vencidos) y `upsert` en destino; ajuste con verificación de "sistema al abrir".
3. **Pantallas** y almacenes.

## Testing Strategy
| Test | Input | Expected Output | Edge Case? |
|---|---|---|---|
| Diferencias del conteo | sistema 20, contado 18 | delta −2 | no |
| Conteo sin diferencias | todo igual | se registra, sin movimientos | sí |
| Baja por vencido que sube | sistema 5, contado 7 | error | sí |
| Contado negativo o decimal | −1, 2.5 | error | sí |
| Traslado al mismo almacén | PB → PB | error | sí |

## Validation Commands
```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

## Acceptance Criteria
- [ ] El conteo físico se registra y cuadra (criterio del PRD).
- [ ] Un traslado conserva lote, vencimiento y costo en el destino.

## Risks
| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Salidas durante el conteo | M | M | Verificar "sistema al abrir" contra el valor actual bajo bloqueo |
