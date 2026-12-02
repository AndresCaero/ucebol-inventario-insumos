# Plan: Fase 1 · Base y modelo

## Summary
Levantar el proyecto con el mismo stack y los mismos patrones que `../motores-ventas-compras` (Next.js 16 con Cache Components, Prisma 7.10.1 fijado con `@prisma/adapter-neon`, Better Auth sin registro público, Tailwind 4, Vitest, pnpm). Dejar resuelto el modelo de datos de insumos, almacenes, lotes, existencias por lote y almacén, kardex inmutable, entradas, salidas por ficha, traslados y ajustes, con roles **Responsable de almacén**, **Administración** y **Auditoría**. La regla FEFO se escribe primero como función pura con pruebas.

## User Story
Como responsable de almacén de la Clínica UCEBOL, quiero que cada lote tenga su vencimiento y su almacén, para que el sistema me diga qué lote entregar primero y el stock cuadre siempre con el kardex.

## Problem → Solution
Repositorio solo con PRD y ADRs → proyecto que compila, con esquema migrado en Neon (rama `dev`), pruebas de FEFO y de dinero en verde, ingreso con roles y datos de ejemplo.

## Metadata
- **Complexity**: Large (proyecto nuevo, ~30 archivos)
- **Source PRD**: `.claude/PRPs/prds/ucebol-inventario-insumos.prd.md`
- **PRD Phase**: 1 · Base y modelo
- **Estimated Files**: 30

---

## UX Design

### Before
N/A: no hay sistema; el almacén se lleva a mano.

### After
```
/ingresar ──► /panel (resumen) ──► menú según rol
  Responsable: Panel · Existencias · Entradas · Salidas · Traslados · Ajustes · Kardex · Insumos · Catálogos
  Administración: lo mismo + Alertas/Reportes + Almacenes + Usuarios
  Auditoría: todo en solo lectura (sin botones de registrar)
```

### Interaction Changes
| Touchpoint | Before | After | Notes |
|---|---|---|---|
| Ingreso | — | Correo y contraseña dados por Administración | Sin registro público |
| Mi cuenta | — | Cambiar contraseña | Igual que motores |
| Usuarios | — | Administración crea cuentas con rol | Igual que motores |

---

## Mandatory Reading

| Priority | File | Lines | Why |
|---|---|---|---|
| P0 | `docs/adr/0002-stock-por-lote-fefo.md` | all | Existencias por lote y almacén, kardex inmutable, FEFO, ficha única |
| P0 | `../motores-ventas-compras/prisma.config.ts` | all | Prisma 7 con `DIRECT_URL` |
| P0 | `../motores-ventas-compras/src/lib/db.ts` | all | `PrismaNeon` + singleton + tipo `Tx` |
| P0 | `../motores-ventas-compras/src/lib/auth.ts` | all | Better Auth, `disableSignUp`, `role` con `input: false`, `nextCookies()` al final |
| P0 | `../motores-ventas-compras/src/lib/dal.ts` | all | `getSession` / `requireUser` / `requireRole` |
| P0 | `../motores-ventas-compras/src/lib/result.ts` | all | `guard()` traduce errores a mensajes |
| P1 | `../motores-ventas-compras/src/lib/money/money.ts` | all | Centavos, `parseAmountToCents`, `formatMoney` |
| P1 | `../motores-ventas-compras/src/lib/fechas.ts` | all | Hora de Bolivia UTC−4 fija |
| P1 | `../motores-ventas-compras/prisma/seed.ts` | 905-943 | Usuario + cuenta `credential` con `hashPassword` |
| P1 | `../motores-ventas-compras/pnpm-workspace.yaml` | all | `allowBuilds` de pnpm 12 |
| P2 | `node_modules/next/dist/docs/01-app` | índice | Cache Components: lo que lee sesión o `searchParams` va dentro de `<Suspense>` |

## External Documentation
No external research needed — se usan los patrones ya resueltos y probados en `motores-ventas-compras` con las mismas versiones.

---

## Patterns to Mirror

### NAMING_CONVENTION
// SOURCE: ../motores-ventas-compras/src/lib/operations/service.ts:360
Modelos y código de dominio en inglés (`Supply`, `Lot`, `registerPurchase`); textos, rutas y acciones de servidor en español (`/salidas`, `registrarSalida`).

### ERROR_HANDLING
// SOURCE: ../motores-ventas-compras/src/lib/result.ts:13-30
```ts
export async function guard<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try { return { ok: true, data: await fn() }; }
  catch (e) { if (e instanceof OperationError ...) return { ok: false, error: e.message }; ... }
}
```
`requireRole` va FUERA de `guard` para que su `redirect()` se propague.

### LOGGING_PATTERN
// SOURCE: ../motores-ventas-compras/src/lib/result.ts:28
Solo `console.error(e)` para errores inesperados; nada más se registra.

### REPOSITORY_PATTERN
// SOURCE: ../motores-ventas-compras/src/lib/operations/service.ts:329-337,678-683
`SELECT … FOR UPDATE` sobre las filas que se tocan, y descuento condicional `updateMany({ where: { stock: { gte: q } } })` con `count === 0` → error.

### SERVICE_PATTERN
// SOURCE: ../motores-ventas-compras/src/lib/dal.ts:22-32
`requireRole(...roles)`; atajos `requireStaff`, `requireAdmin`.

### TEST_STRUCTURE
// SOURCE: ../motores-ventas-compras/vitest.config.mts
Pruebas `src/**/*.test.ts` junto al módulo, entorno `node`, solo funciones puras (sin base de datos).

---

## Modelo de datos (decisiones)

- `Role`: `RESPONSABLE`, `ADMINISTRACION`, `AUDITORIA`.
- `Warehouse`: hasta 3 (se siembran **Insumos Planta Baja** y **Insumos 1er Piso** activos, **Almacén General** inactivo). No se crean más desde la app; se renombran y activan.
- `Supply` (insumo): código único, nombre, presentación, unidad, categoría `MEDICO`/`ODONTOLOGICO`, stock mínimo (sobre el total de almacenes activos), `tracksExpiry` (falso para instrumental sin vencimiento), activo.
- `Supplier`, `Practice`, `Teacher`, `Subject`: catálogos simples.
- `Lot`: un lote **por línea de compra** (así cada lote tiene su precio: valorización por lote). Código del fabricante, vencimiento (nulo si no vence), costo unitario en centavos.
- `Stock`: existencia por `(lotId, warehouseId)` única, cantidad ≥ 0 (CHECK). Guarda `supplyId` para consultar rápido.
- `Movement` (kardex): id autoincremental (orden de registro), tipo `ENTRADA`/`SALIDA`/`TRASLADO_SALIDA`/`TRASLADO_ENTRADA`/`AJUSTE`, cantidad con signo, lote, almacén, insumo, costo unitario del lote, fecha, usuario y referencia a la operación. **Trigger** que impide `UPDATE` y `DELETE`.
- `Purchase` + `PurchaseLine` (entrada por compra), `Dispatch` + `DispatchLine` (salida por ficha; `@@unique([warehouseId, ticketNumber])`), `Transfer` + `TransferLine`, `Adjustment` + `AdjustmentLine`.
- Dinero en `Int` (centavos de Bs). Sin moneda extranjera: la clínica compra en Bs.

## Files to Change

| File | Action | Justification |
|---|---|---|
| `package.json`, `pnpm-workspace.yaml`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `postcss.config.mjs`, `vitest.config.mts`, `prisma.config.ts`, `.gitattributes`, `.env.example`, `LICENSE` | CREATE | Esqueleto igual a motores |
| `prisma/schema.prisma`, `prisma/migrations/*_inicial/migration.sql` | CREATE | Modelo + CHECK + trigger del kardex |
| `src/lib/money.ts` (+test) | CREATE | Centavos de Bs |
| `src/lib/fechas.ts` (+test) | CREATE | Hora de Bolivia, días hasta vencer |
| `src/lib/inventario/fefo.ts` (+test) | CREATE | Asignación FEFO pura |
| `src/lib/db.ts`, `auth.ts`, `auth-client.ts`, `dal.ts`, `result.ts`, `validation.ts`, `labels.ts` | CREATE | Patrones de motores con los roles nuevos |
| `src/app/layout.tsx`, `page.tsx`, `globals.css`, `ingresar/*`, `(app)/layout.tsx`, `barra-usuario.tsx`, `menu.tsx`, `boton-salir.tsx`, `cuenta/*`, `usuarios/*`, `panel/page.tsx`, `api/auth/[...all]/route.ts` | CREATE | Ingreso, menú por rol, cuentas |
| `src/components/ui.tsx`, `formulario-simple.tsx` | CREATE | Componentes de motores |
| `prisma/seed.ts`, `prisma/crear-admin.ts` | CREATE | Datos de ejemplo y primer administrador |

## NOT Building
- Pantallas de entradas, salidas, traslados, ajustes, alertas y reportes (fases 2 a 5).
- Ventas, cobros, integración con caja, lectura de código de barras.

---

## Step-by-Step Tasks

### Task 1: Esqueleto
- **ACTION**: copiar configuración de motores con nombre `ucebol-inventario-insumos`.
- **IMPLEMENT**: mismas versiones fijadas (`next@16.4.6`, `prisma`/`@prisma/client`/`@prisma/adapter-neon` `7.10.1`); sin `exceljs` ni `@react-pdf/renderer` hasta la fase 4.
- **MIRROR**: `../motores-ventas-compras/package.json`.
- **GOTCHA**: pnpm 12 necesita `allowBuilds`; `build` necesita `DATABASE_URL`.
- **VALIDATE**: `pnpm install` y `src/generated/prisma` creado.

### Task 2: FEFO (TDD)
- **ACTION**: `src/lib/inventario/fefo.test.ts` en rojo y luego `fefo.ts`.
- **IMPLEMENT**: `allocateFefo(lotes, cantidad, hoy)` ordena por vencimiento ascendente (sin vencimiento al final), luego por fecha de ingreso y por id; omite lotes vencidos (vencimiento < hoy, por día de La Paz) y lotes en 0; devuelve `[{ lotId, quantity }]` o lanza `InventoryError` con lo disponible.
- **MIRROR**: reglas puras de `../motores-ventas-compras/src/lib/operations/rules.ts`.
- **VALIDATE**: `pnpm test`.

### Task 3: Dinero y fechas (TDD)
- **IMPLEMENT**: `parseAmountToCents`, `formatBs`, `lineSubtotalCents`, `sumCents`; `daysUntil(expiry, hoy)`, `parseDateInput`, `operationDate`.
- **MIRROR**: `money.ts` y `fechas.ts` de motores, sin dólares.
- **VALIDATE**: `pnpm test`.

### Task 4: Esquema y migración
- **IMPLEMENT**: modelo de arriba; CHECK de cantidades y montos; trigger `kardex_inmutable`.
- **GOTCHA**: CHECK y trigger van a mano en `migration.sql` (`migrate dev --create-only`).
- **VALIDATE**: `pnpm prisma validate`, `pnpm db:migrate` contra Neon `dev`.

### Task 5: Auth, DAL y pantallas base
- **IMPLEMENT**: roles nuevos; `requireStaff` (todos), `requireOperador` (Responsable o Administración: pueden registrar), `requireAdmin` (Administración).
- **MIRROR**: `dal.ts`, `usuarios/*`, `cuenta/*` de motores.
- **VALIDATE**: ingresar con cada rol en el navegador.

### Task 6: Seed y crear-admin
- **IMPLEMENT**: 3 usuarios de prueba, 3 almacenes, insumos médicos y odontológicos, prácticas, docentes y materias. Idempotente.
- **VALIDATE**: `pnpm db:seed` dos veces sin duplicar.

---

## Testing Strategy

| Test | Input | Expected Output | Edge Case? |
|---|---|---|---|
| FEFO ordena por vencimiento | lotes 2027-03, 2026-12 | primero 2026-12 | no |
| Sin vencimiento al final | lote sin fecha + lote 2027-01 | primero 2027-01 | sí |
| Cruza lotes | pide 15, lotes de 10 y 10 | 10 + 5 | no |
| Insuficiente | pide 25, hay 20 | error con "hay 20" | sí |
| Vencidos no salen | lote vencido ayer | se omite | sí |
| Empate de vencimiento | misma fecha | el que ingresó antes | sí |
| Cantidad inválida | 0, -1, 1.5 | error | sí |

## Validation Commands
```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
pnpm db:migrate && pnpm db:seed
```

## Acceptance Criteria
- [ ] Las pruebas de asignación por lote pasan (criterio del PRD).
- [ ] Esquema migrado en Neon `dev` y seed aplicado.
- [ ] Ingreso con los tres roles y menú según rol.

## Risks
| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| El trigger del kardex rompe `migrate reset` | B | M | `reset` borra el esquema entero; no se borran filas sueltas |
| Neon pide inicio de sesión | A | M | Pedírselo al usuario |
