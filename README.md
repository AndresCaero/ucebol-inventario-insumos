# Inventario de insumos · Clínica UCEBOL

Inventario de insumos médicos y de prácticas odontológicas de la Clínica UCEBOL: entradas por compra con lote y vencimiento, hasta 3 almacenes, salidas según la ficha pagada en caja (FEFO) y alertas de vencimiento y stock mínimo. Solo entradas y salidas, sin ventas.

**Estado:** archivado (solo lectura). Se cerró en la etapa de plan: tiene el PRD y las decisiones de arquitectura, pero no tiene código.

## Documentos

- Requisitos del producto (PRD, formato ECC): [`.claude/PRPs/prds/ucebol-inventario-insumos.prd.md`](.claude/PRPs/prds/ucebol-inventario-insumos.prd.md)
- Decisiones de arquitectura: [`docs/adr/`](docs/adr/README.md)
- Guía para trabajar con Claude Code + ECC: [`CLAUDE.md`](CLAUDE.md)

## Fases

1. Base y modelo
2. Entradas por compra
3. Salidas por ficha (FEFO)
4. Alertas y reportes (en paralelo con 5)
5. Transferencias y ajustes

## Stack

Next.js 16 · Prisma 7 + Neon · Better Auth · Tailwind CSS 4 · Vercel. Ver [ADR-0001](docs/adr/0001-stack-base.md).
