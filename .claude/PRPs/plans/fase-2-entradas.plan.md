# Plan: Fase 2 · Entradas por compra

## Summary
Registrar compras ya hechas: proveedor, almacén, fecha de compra, factura y líneas con insumo, lote, vencimiento, cantidad y costo unitario en Bs. Cada línea crea un lote propio (valorización por lote), su existencia en el almacén elegido y un movimiento `ENTRADA` en el kardex, todo en una transacción. Incluye el catálogo de insumos, los catálogos simples (proveedores, prácticas, docentes, materias) y la pantalla de existencias.

## User Story
Como responsable de almacén o administración, quiero registrar cada compra con su lote y vencimiento, para que aparezca en las existencias del almacén correcto y se sepa cuánto costó.

## Problem → Solution
Esquema sin pantallas → entradas registradas que se ven en `/existencias` por almacén y lote, y en el kardex.

## Metadata
- **Complexity**: Large
- **Source PRD**: `.claude/PRPs/prds/ucebol-inventario-insumos.prd.md`
- **PRD Phase**: 2 · Entradas
- **Estimated Files**: 18

---

## UX Design

### After
```
/entradas ── lista (fecha, N.º, proveedor, almacén, total) ── [Nueva entrada]
/entradas/nueva
  Almacén [Planta Baja ▾]  Proveedor [▾]  Fecha de compra [ ]  Factura [ ]
  ┌ Insumo [Guantes nitrilo M ▾] Lote [L2405] Vence [2027-06-30] Cant [20] Costo u. [85,00] = Bs 1.700,00 [Quitar]
  └ + Insumo
  Total Bs 1.700,00                                   [Registrar entrada]
/entradas/E-3 ── detalle con lotes creados
/existencias?almacen=PB ── insumo · total · lotes (lote, vence, cantidad, valor)
/insumos, /catalogos ── altas y bajas de catálogo
```

### Interaction Changes
| Touchpoint | Before | After | Notes |
|---|---|---|---|
| Entrada | — | Formulario con líneas | Insumo sin vencimiento: el campo de vencimiento se desactiva |
| Existencias | — | Por almacén, con lotes y valor | Auditoría también lo ve |

---

## Mandatory Reading
| Priority | File | Lines | Why |
|---|---|---|---|
| P0 | `src/lib/inventario/fefo.ts` | all | `InventoryError`, `assertQuantity` |
| P0 | `../motores-ventas-compras/src/lib/operations/service.ts` | 360-502 | `registerPurchase` en una transacción |
| P0 | `../motores-ventas-compras/src/app/(app)/compras/nueva/formulario-compra.tsx` | all | Formulario de líneas en cliente |
| P1 | `../motores-ventas-compras/src/app/(app)/compras/actions.ts` | 1-60 | Acción con zod + `guard` |

## Patterns to Mirror
- SERVICE_PATTERN: `prisma.$transaction(async (tx) => …, TX_OPTIONS)` con validación pura antes (`buildPurchase`).
- ERROR_HANDLING: `InventoryError` con mensaje para la persona; `guard()` en la acción; `requireOperador()` fuera de `guard`.
- TEST_STRUCTURE: reglas puras en `src/lib/inventario/rules.ts` con `rules.test.ts`.

## Files to Change
| File | Action | Justification |
|---|---|---|
| `src/lib/inventario/rules.ts` (+test) | CREATE | `buildPurchase`, `normalizeLotCode`, `stockValueCents` |
| `src/lib/inventario/service.ts` | CREATE | `registerPurchase` transaccional |
| `src/lib/queries.ts` | CREATE | Lecturas para pantallas |
| `src/app/(app)/entradas/**` | CREATE | Lista, nueva, detalle, acciones |
| `src/app/(app)/existencias/page.tsx` | CREATE | Existencias por almacén y lote |
| `src/app/(app)/insumos/**` | CREATE | Catálogo de insumos |
| `src/app/(app)/catalogos/**` | CREATE | Proveedores, prácticas, docentes, materias |
| `prisma/seed-operaciones.ts` | UPDATE | Compras de ejemplo |

## NOT Building
- Anular entradas: el kardex es inmutable; un error se corrige con un ajuste (fase 5).
- Órdenes de compra o aprobación (fuera del PRD).

## Step-by-Step Tasks
1. **Reglas (TDD)**: `buildPurchase(lines, supplies, purchaseDay)`: cantidad entera > 0, costo ≥ 0, insumo activo, vencimiento obligatorio si `tracksExpiry` y nulo si no, vencimiento posterior a la fecha de compra, lote en mayúsculas (`S/L` si está vacío), subtotal y total en centavos.
2. **Servicio**: valida proveedor y almacén activos; crea lotes, compra con líneas, existencias y movimientos `ENTRADA` en una transacción.
3. **Acción**: zod (`monto`, `cantidad`, `fechaOperacion`, `fechaVencimiento`) → servicio → `revalidatePath`.
4. **Pantallas**: lista con filtro de fechas, formulario, detalle, existencias, insumos y catálogos.
5. **Seed**: compras de ejemplo en Planta Baja y en 1er Piso.

## Testing Strategy
| Test | Input | Expected Output | Edge Case? |
|---|---|---|---|
| Subtotal y total | 20 × 85,00 + 3 × 10,50 | 170.000 + 3.150 centavos | no |
| Falta vencimiento | insumo que vence, sin fecha | error | sí |
| Instrumental | insumo sin vencimiento con fecha | se guarda sin fecha | sí |
| Vence antes de la compra | vence 2026-11-01, compra 2026-12-02 | error | sí |
| Insumo inactivo | — | error | sí |
| Lote vacío | "" | "S/L" | sí |

## Validation Commands
```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```
Navegador: registrar una entrada en Planta Baja y verla en `/existencias?almacen=PB`.

## Acceptance Criteria
- [ ] Una compra aparece en las existencias del almacén correcto (criterio del PRD).
- [ ] Kardex con un movimiento `ENTRADA` por lote.

## Risks
| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Lista de insumos larga en el `<select>` | M | B | Agrupar por categoría |
