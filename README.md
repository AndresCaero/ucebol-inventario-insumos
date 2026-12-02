# Inventario de insumos · Clínica UCEBOL

Inventario de insumos médicos y de prácticas odontológicas de la Clínica Universitaria UCEBOL (Santa Cruz, Bolivia). Registra las entradas por compra con lote, vencimiento y precio, en hasta 3 almacenes. Registra las salidas según la ficha pagada en caja, descontando primero el lote que vence antes (FEFO). Tiene kardex, alertas de vencimiento y de stock mínimo, y reportes. Solo lleva entradas y salidas: el cobro sigue en el sistema de caja.

**Estado:** en producción desde el 2026-12-02. Las 5 fases del PRD están terminadas.
**Dirección:** https://ucebol-inventario-insumos.vercel.app

## Qué hace

- **Entradas por compra:** proveedor, almacén, fecha y factura. Cada línea es un lote con su vencimiento y su costo en Bs.
- **Salidas por ficha de caja:** número y fecha de la ficha, estudiante o paciente, práctica, docente y materia. El sistema descuenta primero el lote que vence antes y dice qué lotes entregar. Una ficha repetida en el mismo almacén se avisa y se bloquea; en otro almacén solo se avisa.
- **Existencias** por almacén y lote, valorizadas por lote.
- **Kardex** por insumo y almacén. No se puede modificar ni borrar: lo impide la base de datos.
- **Alertas:** lotes vencidos o que vencen en 30, 60 o 90 días, e insumos en su stock mínimo.
- **Reportes** en pantalla, Excel y PDF: existencias, movimientos, vencimientos y consumo por práctica, docente, materia, categoría e insumo. Muestran si las existencias cuadran con el kardex.
- **Traslados** entre almacenes, que conservan el lote, el vencimiento y el costo.
- **Ajustes:** conteo físico, baja por vencimiento y merma, con su motivo.
- **Roles:** Responsable de almacén, Administración (además maneja almacenes y usuarios) y Auditoría (solo lectura). Las cuentas las crea Administración, que también puede quitarles el acceso o asignarles una contraseña nueva si la olvidan.

Guía de uso para el personal: [Guía de uso · Inventario de insumos UCEBOL](https://claude.ai/artifact/YRMAbpkmkGNaahWn5DTT9i) (documento compartible; también se exporta a PDF o Word).

Almacenes: Insumos Planta Baja y Insumos 1er Piso (activos) y Almacén General (inactivo, se activa en *Almacenes*).

## Poner en marcha en una PC

Requisitos: Node 22 o más nuevo y pnpm.

```bash
pnpm install
cp .env.example .env     # completar con la rama "dev" de Neon
pnpm db:migrate          # aplica las migraciones
pnpm db:seed             # datos de ejemplo (solo en dev)
pnpm dev                 # http://localhost:3000
```

En PowerShell con los scripts bloqueados, use `pnpm.cmd` en lugar de `pnpm`.

Otros comandos: `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build` y `pnpm db:verificar` (revisa el cuadre del stock con el kardex y que el kardex esté protegido).

## Documentos

- Requisitos del producto (PRD, formato ECC): [`.claude/PRPs/prds/ucebol-inventario-insumos.prd.md`](.claude/PRPs/prds/ucebol-inventario-insumos.prd.md)
- Planes de cada fase: [`.claude/PRPs/plans/`](.claude/PRPs/plans/)
- Decisiones de arquitectura: [`docs/adr/`](docs/adr/README.md)
- Guía para trabajar con Claude Code + ECC, y para desplegar: [`CLAUDE.md`](CLAUDE.md)

## Stack

Next.js 16 · Prisma 7 + Neon (PostgreSQL) · Better Auth · Tailwind CSS 4 · Vitest · Vercel. Ver [ADR-0001](docs/adr/0001-stack-base.md).

## Licencia

MIT. Ver [LICENSE](LICENSE).
