import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FiltroFechas } from "@/components/filtro-fechas";
import { Cargando, Encabezado, Monto, TablaCaja, Vacio } from "@/components/ui";
import { requireStaff } from "@/lib/dal";
import { formatDateBo } from "@/lib/fechas";
import { CATEGORY_LABEL, MOVEMENT_LABEL, REASON_LABEL } from "@/lib/labels";
import { kardexData, listWarehouses, supplyList } from "@/lib/queries";
import { rangeFromSearchParams } from "@/lib/rango";

export const metadata: Metadata = { title: "Kardex" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function KardexPage({ searchParams }: PageProps<"/kardex">) {
  return (
    <>
      <Encabezado
        titulo="Kardex"
        descripcion="Todos los movimientos de un insumo, en el orden en que se registraron. No se pueden modificar ni borrar."
      />
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}

type Row = Awaited<ReturnType<typeof kardexData>>["rows"][number];

function Referencia({ m }: { m: Row }) {
  if (m.purchase)
    return (
      <Link href={`/entradas/${m.purchase.id}`} className="enlace">
        E-{m.purchase.number}
        <span className="block text-xs font-normal text-tinta-suave">{m.purchase.supplier.name}</span>
      </Link>
    );
  if (m.dispatch)
    return (
      <Link href={`/salidas/${m.dispatch.id}`} className="enlace">
        S-{m.dispatch.number} · ficha {m.dispatch.ticketNumber}
        <span className="block text-xs font-normal text-tinta-suave">{m.dispatch.recipientName}</span>
      </Link>
    );
  if (m.transfer)
    return (
      <Link href={`/traslados/${m.transfer.id}`} className="enlace">
        T-{m.transfer.number}
      </Link>
    );
  if (m.adjustment)
    return (
      <Link href={`/ajustes/${m.adjustment.id}`} className="enlace">
        A-{m.adjustment.number}
        <span className="block text-xs font-normal text-tinta-suave">{REASON_LABEL[m.adjustment.reason]}</span>
      </Link>
    );
  return null;
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/kardex">["searchParams"] }) {
  await requireStaff();
  const sp = await searchParams;
  const { desde, hasta, mesActual } = rangeFromSearchParams(sp);
  // Todos los insumos, también los dados de baja: su historia sigue consultable.
  const [insumos, almacenes] = await Promise.all([supplyList(), listWarehouses()]);
  const insumoId = first(sp.insumo);
  const insumo = insumos.find((i) => i.id === insumoId);
  const almacen = almacenes.find((a) => a.id === first(sp.almacen));

  const filtro = (
    <form method="get" action="/kardex" className="caja flex flex-wrap items-end gap-3 p-4">
      <label className="min-w-64 flex-[2]">
        <span className="etiqueta">Insumo</span>
        <select name="insumo" defaultValue={insumo?.id ?? ""} className="campo" required>
          <option value="">Elija el insumo…</option>
          {Object.entries(CATEGORY_LABEL).map(([cat, label]) => (
            <optgroup key={cat} label={label}>
              {insumos
                .filter((i) => i.category === cat)
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.code} · {i.name}
                    {i.active ? "" : " (de baja)"}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label className="min-w-44 flex-1">
        <span className="etiqueta">Almacén</span>
        <select name="almacen" defaultValue={almacen?.id ?? ""} className="campo">
          <option value="">Todos</option>
          {almacenes.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
      <input type="hidden" name="desde" value={desde} />
      <input type="hidden" name="hasta" value={hasta} />
      <button type="submit" className="boton boton-primario">
        Ver kardex
      </button>
    </form>
  );

  if (!insumo) {
    return (
      <div className="space-y-4">
        {filtro}
        <Vacio>Elija un insumo para ver sus movimientos.</Vacio>
      </div>
    );
  }

  const { opening, rows } = await kardexData(insumo.id, almacen?.id, desde, hasta);
  const ruta = `/kardex?insumo=${insumo.id}${almacen ? `&almacen=${almacen.id}` : ""}`;
  const final = rows.length > 0 ? rows[rows.length - 1].balance : opening;
  const cols = almacen ? 9 : 10;

  return (
    <div className="space-y-4">
      {filtro}
      <FiltroFechas ruta={ruta} desde={desde} hasta={hasta} mesActual={mesActual} />
      <h2 className="text-xl font-semibold">
        {insumo.name} · {almacen?.name ?? "todos los almacenes"}
      </h2>
      <TablaCaja etiqueta="Movimientos del kardex">
        <table className="tabla">
          <thead>
            <tr>
              <th>N.º</th>
              <th>Fecha</th>
              <th>Movimiento</th>
              <th>Referencia</th>
              {!almacen && <th>Almacén</th>}
              <th>Lote</th>
              <th className="num">Entra</th>
              <th className="num">Sale</th>
              <th className="num">Saldo</th>
              <th className="num">Costo u.</th>
            </tr>
          </thead>
          <tbody>
            <tr className="bg-banco/60">
              <td colSpan={cols - 2} className="text-tinta-suave">
                Saldo al inicio del período
              </td>
              <td className="num font-semibold">{opening}</td>
              <td />
            </tr>
            {rows.length === 0 && (
              <tr>
                <td colSpan={cols} className="py-6 text-center text-tinta-suave">
                  Sin movimientos en el período.
                </td>
              </tr>
            )}
            {rows.map((m) => (
              <tr key={m.id}>
                <td className="cifra text-tinta-suave">{m.id}</td>
                <td className="cifra">{formatDateBo(m.date)}</td>
                <td>
                  {MOVEMENT_LABEL[m.type]}
                  <span className="block text-xs text-tinta-suave">{m.user.name}</span>
                </td>
                <td>
                  <Referencia m={m} />
                </td>
                {!almacen && <td>{m.warehouse.name}</td>}
                <td className="font-mono text-sm whitespace-nowrap">{m.lot.lotCode}</td>
                <td className="num text-ok">{m.quantity > 0 ? m.quantity : ""}</td>
                <td className="num text-alerta">{m.quantity < 0 ? -m.quantity : ""}</td>
                <td className="num font-semibold">{m.balance}</td>
                <td className="num">
                  <Monto cents={m.unitCostCents} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={cols - 2}>Saldo al final del período</td>
              <td className="num">
                {final} {insumo.unit}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </TablaCaja>
    </div>
  );
}
