import "server-only";
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { formatDateBo } from "@/lib/fechas";
import { MOVEMENT_LABEL } from "@/lib/labels";
import { formatBs } from "@/lib/money";
import type { ReportData } from "@/lib/queries";
import type { ConsumptionRow } from "./build";

const TINTA = "#17252a";
const SUAVE = "#46575d";
const FILETE = "#d0dcdd";
const BANCO = "#e9f0f0";
const ACENTO = "#0f766e";
const ALERTA = "#b42318";
const OK = "#2f6f3e";

const s = StyleSheet.create({
  page: { padding: 28, paddingBottom: 40, fontSize: 8.5, fontFamily: "Helvetica", color: TINTA },
  marca: { fontSize: 7, color: ACENTO, letterSpacing: 1.5, textTransform: "uppercase" },
  titulo: { fontSize: 16, fontFamily: "Helvetica-Bold", marginTop: 4 },
  sub: { fontSize: 9, color: SUAVE, marginTop: 2 },
  h2: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 16, marginBottom: 6 },
  fila: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: FILETE, paddingVertical: 3.5 },
  cabecera: { flexDirection: "row", backgroundColor: TINTA, color: "#ffffff", paddingVertical: 4, fontFamily: "Helvetica-Bold" },
  total: { flexDirection: "row", backgroundColor: BANCO, paddingVertical: 4, fontFamily: "Helvetica-Bold", borderTopWidth: 1, borderTopColor: TINTA },
  c: { paddingHorizontal: 3 },
  num: { paddingHorizontal: 3, textAlign: "right" },
  cuadre: { marginTop: 10, padding: 6, fontFamily: "Helvetica-Bold" },
  pie: { position: "absolute", bottom: 16, left: 28, right: 28, fontSize: 7, color: SUAVE, flexDirection: "row", justifyContent: "space-between" },
});

type Col = { h: string; w: number; num?: boolean };

function Tabla({ cols, rows, total }: { cols: Col[]; rows: string[][]; total?: string[] }) {
  return (
    <View>
      <View style={s.cabecera} fixed>
        {cols.map((c) => (
          <Text key={c.h} style={[c.num ? s.num : s.c, { width: `${c.w}%` }]}>
            {c.h}
          </Text>
        ))}
      </View>
      {rows.map((r, i) => (
        <View key={i} style={s.fila} wrap={false}>
          {r.map((v, j) => (
            <Text key={j} style={[cols[j].num ? s.num : s.c, { width: `${cols[j].w}%` }]}>
              {v}
            </Text>
          ))}
        </View>
      ))}
      {total && (
        <View style={s.total} wrap={false}>
          {total.map((v, j) => (
            <Text key={j} style={[cols[j].num ? s.num : s.c, { width: `${cols[j].w}%` }]}>
              {v}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

function Consumo({ titulo, columna, filas }: { titulo: string; columna: string; filas: ConsumptionRow[] }) {
  return (
    <View wrap={filas.length > 25}>
      <Text style={s.h2}>{titulo}</Text>
      {filas.length === 0 ? (
        <Text style={s.sub}>Sin salidas en el período.</Text>
      ) : (
        <Tabla
          cols={[
            { h: columna, w: 52 },
            { h: "Fichas", w: 14, num: true },
            { h: "Unidades", w: 14, num: true },
            { h: "Valor", w: 20, num: true },
          ]}
          rows={filas.map((f) => [f.key, String(f.dispatches), String(f.quantity), formatBs(f.valueCents)])}
        />
      )}
    </View>
  );
}

function ReportePdf({ r, periodo, generado }: { r: ReportData; periodo: string; generado: string }) {
  const cuadra = r.diferencias.length === 0;
  return (
    <Document title={`Inventario de insumos ${periodo}`} author="Clínica UCEBOL" language="es-BO">
      <Page size="A4" style={s.page}>
        <Text style={s.marca}>Clínica Universitaria UCEBOL</Text>
        <Text style={s.titulo}>Reporte de inventario de insumos</Text>
        <Text style={s.sub}>
          Período: {periodo}. Existencias al {generado}. Valores al costo de cada lote.
        </Text>
        <Text style={[s.cuadre, { color: cuadra ? OK : ALERTA, backgroundColor: cuadra ? "#e3f1e6" : "#fde8e6" }]}>
          {cuadra ? "Las existencias cuadran con el kardex." : `ATENCIÓN: ${r.diferencias.length} lotes no cuadran con el kardex.`}
        </Text>

        <Text style={s.h2}>Movimientos del período</Text>
        <Tabla
          cols={[
            { h: "Movimiento", w: 46 },
            { h: "Renglones", w: 16, num: true },
            { h: "Unidades", w: 16, num: true },
            { h: "Valor", w: 22, num: true },
          ]}
          rows={Object.entries(MOVEMENT_LABEL).map(([k, label]) => {
            const t = r.totales[k] ?? { count: 0, quantity: 0, valueCents: 0 };
            return [label, String(t.count), String(t.quantity), formatBs(t.valueCents)];
          })}
        />

        <Text style={s.h2}>Existencias valorizadas</Text>
        {r.stock.rows.length === 0 ? (
          <Text style={s.sub}>No hay existencias.</Text>
        ) : (
          <Tabla
            cols={[
              { h: "Almacén", w: 24 },
              { h: "Insumo", w: 40 },
              { h: "Lotes", w: 8, num: true },
              { h: "Cantidad", w: 12, num: true },
              { h: "Valor", w: 16, num: true },
            ]}
            rows={r.stock.rows.map((x) => [x.warehouseName, x.supplyName, String(x.lots), `${x.quantity} ${x.unit}`, formatBs(x.valueCents)])}
            total={["Total", "", "", "", formatBs(r.stock.totalCents)]}
          />
        )}

        <Text style={s.h2} break={r.stock.rows.length > 20}>
          Vencimientos (vencidos y próximos 90 días)
        </Text>
        {r.expiry.rows.length === 0 ? (
          <Text style={s.sub}>Nada vence en los próximos 90 días.</Text>
        ) : (
          <Tabla
            cols={[
              { h: "Insumo", w: 32 },
              { h: "Almacén", w: 20 },
              { h: "Lote", w: 12 },
              { h: "Vence", w: 12 },
              { h: "Días", w: 8, num: true },
              { h: "Cant.", w: 16, num: true },
            ]}
            rows={r.expiry.rows.map((e) => [
              e.supplyName,
              e.warehouseName,
              e.lotCode,
              e.expiresAt ? formatDateBo(e.expiresAt) : "",
              e.days < 0 ? "vencido" : String(e.days),
              `${e.quantity} ${e.unit}`,
            ])}
          />
        )}

        <Consumo titulo="Consumo por práctica o servicio" columna="Práctica" filas={r.consumo.practice} />
        <Consumo titulo="Consumo por docente" columna="Docente" filas={r.consumo.teacher} />
        <Consumo titulo="Consumo por materia" columna="Materia" filas={r.consumo.subject} />
        <Consumo titulo="Consumo por categoría" columna="Categoría" filas={r.consumo.category} />
        <Consumo titulo="Consumo por insumo" columna="Insumo" filas={r.consumo.supply} />

        <View style={s.pie} fixed>
          <Text>Generado el {generado}</Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

export async function reportToPdf(r: ReportData, desde: string, hasta: string): Promise<Buffer> {
  const periodo = `${formatDateBo(new Date(`${desde}T12:00:00-04:00`))} al ${formatDateBo(new Date(`${hasta}T12:00:00-04:00`))}`;
  return renderToBuffer(<ReportePdf r={r} periodo={periodo} generado={formatDateBo(new Date())} />);
}
