# Plan: Fase 4 · Alertas y reportes

## Summary
Alertas de vencimiento (vencido, 30, 60 y 90 días) y de stock mínimo; panel con el resumen; reportes del período en pantalla, Excel y PDF: existencias valorizadas por lote, movimientos, vencimientos y consumo por categoría, práctica, docente y materia; y el cuadre de existencias contra el kardex.

## User Story
Como administración (y la responsable), quiero ver qué vence pronto, qué está bajo el mínimo y cuánto se consumió por práctica, docente y materia, para reponer a tiempo, evitar vencidos y rendir cuentas.

## Metadata
- **Complexity**: Large
- **Source PRD**: `.claude/PRPs/prds/ucebol-inventario-insumos.prd.md`
- **PRD Phase**: 4 · Alertas y reportes (en paralelo con 5)
- **Estimated Files**: 12

## UX Design
```
/panel    ── tarjetas: vencidos · vence ≤30 · ≤60 · ≤90 · bajo mínimo · valor total
/alertas  ── [almacén] tabla de lotes por vencer (chip de color) + insumos bajo mínimo
/reportes ── [desde–hasta] [Excel] [PDF]
             Cuadre con el kardex: ✓ cuadra / ✗ N diferencias
             Existencias valorizadas · Consumo por práctica / docente / materia / categoría
```

## Mandatory Reading
| Priority | File | Lines | Why |
|---|---|---|---|
| P0 | `../motores-ventas-compras/src/lib/reports/excel.ts` | all | `addTable` con exceljs |
| P0 | `../motores-ventas-compras/src/lib/reports/pdf.tsx` | all | `Tabla` con @react-pdf/renderer |
| P0 | `../motores-ventas-compras/src/app/(app)/reportes/descargar/route.ts` | all | Descarga con sesión y límites |
| P1 | `src/lib/inventario/vencimiento.ts` | all | `expiryBucket`, `isBelowMin` |
| P1 | `src/lib/inventario/kardex.ts` | all | `reconcile` |

## Patterns to Mirror
- Reportes: los datos se arman una sola vez en `src/lib/reports/build.ts` (funciones puras, probadas) y los usan la pantalla, el Excel y el PDF.
- Descarga: route handler con `getSession()`; 401 sin sesión; período máximo de un año.

## Files to Change
| File | Action | Justification |
|---|---|---|
| `package.json` | UPDATE | `exceljs`, `@react-pdf/renderer` (mismas versiones que motores) |
| `src/lib/reports/build.ts` (+test) | CREATE | Alertas, consumo agrupado, existencias valorizadas |
| `src/lib/reports/excel.ts`, `pdf.tsx` | CREATE | Archivos descargables |
| `src/lib/queries.ts` | UPDATE | `alertsData`, `reportData`, `reconciliationData` |
| `src/app/(app)/alertas/page.tsx` | CREATE | Alertas |
| `src/app/(app)/reportes/page.tsx`, `descargar/route.ts` | CREATE | Reportes |
| `src/app/(app)/panel/page.tsx` | UPDATE | Resumen con alertas |

## NOT Building
- Envío de alertas por correo o WhatsApp.
- Gráficos (tablas y cifras alcanzan para el control administrativo).

## Step-by-Step Tasks
1. **Reglas (TDD)**: `expiryAlerts(lotes, hoy)`, `minStockAlerts(insumos)`, `consumptionBy(movs, clave)`, `stockSummary(filas)`.
2. **Consultas**: existencias actuales (almacenes activos), movimientos `SALIDA` del período con práctica/docente/materia, cuadre `Stock` vs Σ`Movement`.
3. **Excel y PDF** con las mismas tablas.
4. **Pantallas** y panel.

## Testing Strategy
| Test | Input | Expected Output | Edge Case? |
|---|---|---|---|
| Alertas de vencimiento | lotes vencido, 10, 45, 80, 200 días, sin vencimiento | 4 alertas ordenadas, conteo por grupo | sí |
| Bajo mínimo | total 9, mínimo 10 | alerta | no |
| Consumo por práctica | 3 salidas, 2 de la misma práctica | 2 filas, sumas correctas, «Sin práctica» para nulos | sí |
| Existencias valorizadas | 2 lotes con costos distintos | valor = Σ cantidad × costo | no |

## Validation Commands
```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```
Navegador: `/reportes` muestra «Cuadra con el kardex» y descarga Excel y PDF.

## Acceptance Criteria
- [ ] El reporte de existencias cuadra con el kardex (criterio del PRD).

## Risks
| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| PDF pesado en Vercel | B | M | Límite de un año y tablas compactas |
