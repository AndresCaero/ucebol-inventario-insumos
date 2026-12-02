# Inventario de insumos · Clínica UCEBOL

Inventario de insumos médicos y de prácticas odontológicas de la Clínica UCEBOL: entradas por compra con lote y vencimiento, hasta 3 almacenes, salidas según la ficha pagada en caja (FEFO) y alertas de vencimiento y stock mínimo. Solo entradas y salidas, sin ventas.

## Cómo trabajar en este proyecto (ECC)

Este proyecto se planifica y construye con el plugin **ECC** (`ecc@ecc`):

1. Leer el PRD: `.claude/PRPs/prds/ucebol-inventario-insumos.prd.md`, y las decisiones en `docs/adr/`.
2. Planificar la siguiente fase pendiente del PRD con `/prp-plan` (o `/ecc:blueprint` para varias fases).
3. Implementar con `/prp-implement` y TDD (`tdd-workflow`).
4. Antes de cada commit: `/code-review`, y `security-review` si se tocan auth, datos sensibles o dinero.
5. Nueva decisión de arquitectura → nuevo ADR en `docs/adr/` (skill `architecture-decision-records`).
6. Al cerrar una fase, marcarla `complete` en la tabla de fases del PRD.

## Stack

Next.js 16 · TypeScript · Tailwind CSS 4 · Prisma 7 + Neon (PostgreSQL) · Better Auth · Vitest · pnpm · Vercel (ver ADR-0001).
Next.js 16 tiene cambios incompatibles: leer `node_modules/next/dist/docs/` antes de escribir código. Referencia de patrones ya resueltos: `../farmacia-ucebol`.

## Comandos

```bash
pnpm install          # instala y genera el cliente de Prisma
pnpm dev              # en PowerShell con scripts bloqueados: pnpm.cmd dev --port 3100
pnpm build            # prisma generate + next build (necesita DATABASE_URL)
pnpm lint
pnpm typecheck        # next typegen + tsc --noEmit
pnpm test             # Vitest: FEFO, dinero, fechas, vencimientos, salidas, kardex, ajustes, reportes, validación
pnpm db:migrate       # migraciones contra la rama dev de Neon (DIRECT_URL)
pnpm db:seed          # datos de ejemplo, idempotente (SEED_PASSWORD). Solo dev.
pnpm db:inicializar   # crea los 3 almacenes reales (sin datos de ejemplo). Sirve para producción.
pnpm db:verificar     # solo lectura: triggers del kardex y cuadre existencias vs kardex
pnpm db:crear-admin   # primera cuenta de Administración; pide la contraseña sin mostrarla
```

Configuración: copiar `.env.example` a `.env`. Base de datos: proyecto Neon `ucebol-inventario-insumos` (id `plain-heart-15345157`, São Paulo, org del usuario), ramas `production` (por defecto) y `dev` (sin auto-borrado). En local se usa `dev`. Usuarios de prueba del seed: `admin@ucebol.test`, `almacen@ucebol.test`, `auditoria@ucebol.test` (contraseña: `SEED_PASSWORD`).
Ojo: `preview_start` toma `E:\PROYECTOS\.claude\launch.json` (farmacia); para este repo, levantar `pnpm.cmd dev --port 3100` en una terminal.

## Despliegue (Vercel)

- Producción: https://ucebol-inventario-insumos.vercel.app (proyecto Vercel `ucebol-inventario-insumos`, equipo `acaerob-6580`, `vercel.json` fija el framework Next.js). Usa la rama `production` de Neon, sin datos de ejemplo.
- Variables en Vercel (Production): `DATABASE_URL`, `DIRECT_URL`, `BETTER_AUTH_SECRET` (distinto al local) y `BETTER_AUTH_URL` (la URL de arriba; sin ella el ingreso da 403).
- Las mismas variables, en local, en `.env.production.local` (ignorado por git). Para correr un script contra producción: `DOTENV_CONFIG_PATH=.env.production.local pnpm db:deploy` (o `db:verificar`, `db:inicializar`, `db:crear-admin`). Nunca `migrate dev`, `migrate reset` ni `db:seed` contra producción.
- Desplegar: `vercel.cmd deploy --prod`. Para que cada push a `main` se despliegue solo, conectar el repositorio de GitHub en Vercel.

## Dónde está cada cosa

- `prisma/schema.prisma` + `prisma/migrations/*_inicial/migration.sql`: modelo; los CHECK y el trigger `kardex_inmutable` (prohíbe UPDATE, DELETE y TRUNCATE en `Movement`) están escritos a mano al final de la migración.
- `src/lib/inventario/`: reglas puras con pruebas (`fefo.ts`, `rules.ts`, `salidas.ts`, `ajustes.ts`, `kardex.ts`, `vencimiento.ts`) y `service.ts` con las transacciones (entradas, salidas FEFO con `SELECT … FOR UPDATE`, traslados, ajustes).
- `src/lib/reports/`: `build.ts` (alertas, consumo, existencias; lo usan pantalla, Excel y PDF), `excel.ts`, `pdf.tsx`.
- `src/lib/queries.ts`: lecturas para las pantallas. `src/lib/dal.ts`: sesión y roles (`requireStaff`, `requireOperador`, `requireAdmin`).
- `src/app/(app)/`: pantallas. Patrón: cascarón estático + `<Suspense>` con un componente async que exige el rol. Acciones en `actions.ts` que devuelven `Result` vía `guard()`.
- Decisiones: ADR-0002 (lote, FEFO, kardex) y ADR-0003 (un lote por línea de compra, valorización por lote, datos de la ficha).

## Roles

- **RESPONSABLE** (responsable de almacén): entradas, salidas, traslados, ajustes, insumos y catálogos.
- **ADMINISTRACION**: todo lo anterior, más almacenes y usuarios (crear, cambiar rol, quitar acceso, restablecer contraseña).
- **AUDITORIA**: solo lectura de todo, incluidos reportes.

## Reglas del proyecto

- Interfaz y textos en español de Bolivia; moneda Bs (y USD donde aplique).
- Dinero siempre en enteros (centavos); nunca `float` para montos.
- Secretos solo en `.env` (ignorado por git); `.env.example` sin valores reales.
- Commits en español y **sin** líneas `Co-Authored-By` ni firmas de Claude.
- El stock se deriva de una bitácora inmutable de movimientos (kardex); las salidas descuentan el lote que vence primero (FEFO) dentro de una transacción (ADR-0002).
- No hay ventas ni cobros: la ficha de caja es solo una referencia externa única por almacén.
