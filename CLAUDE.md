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

Por definir en la fase 1 (`pnpm dev`, `pnpm build`, `pnpm test`, `pnpm lint`, `pnpm typecheck`).

## Reglas del proyecto

- Interfaz y textos en español de Bolivia; moneda Bs (y USD donde aplique).
- Dinero siempre en enteros (centavos); nunca `float` para montos.
- Secretos solo en `.env` (ignorado por git); `.env.example` sin valores reales.
- Commits en español y **sin** líneas `Co-Authored-By` ni firmas de Claude.
- El stock se deriva de una bitácora inmutable de movimientos (kardex); las salidas descuentan el lote que vence primero (FEFO) dentro de una transacción (ADR-0002).
- No hay ventas ni cobros: la ficha de caja es solo una referencia externa única por almacén.
