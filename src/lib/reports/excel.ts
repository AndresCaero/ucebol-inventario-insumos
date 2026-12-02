import "server-only";
import ExcelJS from "exceljs";
import { formatDateBo } from "@/lib/fechas";
import { MOVEMENT_LABEL } from "@/lib/labels";
import type { ReportData } from "@/lib/queries";
import type { ConsumptionRow } from "./build";

const MONEY = "#,##0.00";
const TINTA = "FF17252A";
const BANCO = "FFE9F0F0";

/** Centavos → número para la celda (solo al escribir; los cálculos se hicieron en centavos). */
const n = (cents: number) => cents / 100;

type Col = { header: string; width: number; fmt?: string };

function addTable(ws: ExcelJS.Worksheet, columns: Col[], rows: unknown[][], total?: unknown[]) {
  ws.columns = columns.map((c) => ({ header: c.header, width: c.width, style: c.fmt ? { numFmt: c.fmt } : {} }));
  const header = ws.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TINTA } };
  header.alignment = { vertical: "middle", wrapText: true };
  header.height = 30;
  for (const r of rows) ws.addRow(r);
  if (total) {
    const row = ws.addRow(total);
    row.font = { bold: true };
    row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BANCO } };
  }
  ws.views = [{ state: "frozen", ySplit: 1 }];
}

const periodo = (desde: string, hasta: string) =>
  `${formatDateBo(new Date(`${desde}T12:00:00-04:00`))} al ${formatDateBo(new Date(`${hasta}T12:00:00-04:00`))}`;

function consumoSheet(wb: ExcelJS.Workbook, nombre: string, columna: string, filas: ConsumptionRow[]) {
  addTable(
    wb.addWorksheet(nombre),
    [
      { header: columna, width: 36 },
      { header: "Fichas", width: 10 },
      { header: "Unidades", width: 12 },
      { header: "Valor Bs", width: 15, fmt: MONEY },
    ],
    filas.map((f) => [f.key, f.dispatches, f.quantity, n(f.valueCents)]),
    ["Total", "", filas.reduce((s, f) => s + f.quantity, 0), n(filas.reduce((s, f) => s + f.valueCents, 0))],
  );
}

export async function reportToExcel(r: ReportData, desde: string, hasta: string): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Inventario de insumos · Clínica UCEBOL";
  wb.created = new Date();

  const resumen = wb.addWorksheet("Resumen");
  resumen.columns = [{ width: 40 }, { width: 14 }, { width: 14 }, { width: 18, style: { numFmt: MONEY } }];
  resumen.addRow(["Inventario de insumos · Clínica UCEBOL"]).font = { bold: true, size: 14 };
  resumen.addRow([`Período: ${periodo(desde, hasta)}. Existencias al ${formatDateBo(new Date())}.`]);
  resumen.addRow([
    r.diferencias.length === 0
      ? "Las existencias cuadran con el kardex."
      : `ATENCIÓN: ${r.diferencias.length} lotes no cuadran con el kardex.`,
  ]).font = { bold: true, color: { argb: r.diferencias.length === 0 ? "FF2F6F3E" : "FFB42318" } };
  resumen.addRow([]);
  const head = resumen.addRow(["Movimiento", "Renglones", "Unidades", "Valor Bs"]);
  head.font = { bold: true, color: { argb: "FFFFFFFF" } };
  head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TINTA } };
  for (const [k, label] of Object.entries(MOVEMENT_LABEL)) {
    const t = r.totales[k] ?? { count: 0, quantity: 0, valueCents: 0 };
    resumen.addRow([label, t.count, t.quantity, n(t.valueCents)]);
  }
  resumen.addRow([]);
  resumen.addRow(["Valor de las existencias (por lote)", "", "", n(r.stock.totalCents)]).font = { bold: true };
  resumen.addRow(["Valores al costo de cada lote. Salidas y ajustes negativos con signo menos."]).font = {
    italic: true,
    color: { argb: "FF46575D" },
  };

  addTable(
    wb.addWorksheet("Existencias"),
    [
      { header: "Almacén", width: 24 },
      { header: "Insumo", width: 40 },
      { header: "Lotes", width: 8 },
      { header: "Cantidad", width: 11 },
      { header: "Unidad", width: 10 },
      { header: "Valor Bs", width: 15, fmt: MONEY },
    ],
    r.stock.rows.map((s) => [s.warehouseName, s.supplyName, s.lots, s.quantity, s.unit, n(s.valueCents)]),
    ["Total", "", "", "", "", n(r.stock.totalCents)],
  );

  addTable(
    wb.addWorksheet("Vencimientos"),
    [
      { header: "Insumo", width: 40 },
      { header: "Almacén", width: 24 },
      { header: "Lote", width: 14 },
      { header: "Vence", width: 12 },
      { header: "Días", width: 8 },
      { header: "Cantidad", width: 11 },
      { header: "Valor Bs", width: 15, fmt: MONEY },
    ],
    r.expiry.rows.map((e) => [
      e.supplyName,
      e.warehouseName,
      e.lotCode,
      e.expiresAt ? formatDateBo(e.expiresAt) : "",
      e.days,
      e.quantity,
      n(e.valueCents),
    ]),
  );

  consumoSheet(wb, "Consumo por práctica", "Práctica o servicio", r.consumo.practice);
  consumoSheet(wb, "Consumo por docente", "Docente", r.consumo.teacher);
  consumoSheet(wb, "Consumo por materia", "Materia", r.consumo.subject);
  consumoSheet(wb, "Consumo por categoría", "Categoría", r.consumo.category);
  consumoSheet(wb, "Consumo por insumo", "Insumo", r.consumo.supply);

  return Buffer.from(await wb.xlsx.writeBuffer());
}
