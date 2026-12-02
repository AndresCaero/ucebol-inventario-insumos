import Link from "next/link";

const FUNCIONES = [
  "Entradas por compra con lote, vencimiento y precio",
  "Salidas por ficha de caja: sale primero el lote que vence antes",
  "Aviso si la misma ficha ya se entregó en el almacén",
  "Kardex por insumo y almacén que no se puede borrar",
  "Alertas de vencimiento (30, 60 y 90 días) y de stock mínimo",
  "Reportes en Excel y PDF, y consumo por práctica, docente y materia",
];

export default function Inicio() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-10 px-4 py-12 sm:py-16">
      <header className="flex flex-col gap-3">
        <p className="font-mono text-xs tracking-widest text-acento uppercase">Clínica Universitaria UCEBOL</p>
        <h1 className="text-3xl font-semibold text-balance sm:text-4xl">Inventario de insumos médicos y odontológicos</h1>
        <p className="text-lg text-pretty text-tinta-suave">
          Lo que entra por compra y lo que sale con la ficha pagada en caja, lote por lote, en cada almacén. Solo entradas y salidas: el
          cobro sigue en el sistema de caja.
        </p>
        <div className="mt-2">
          <Link href="/ingresar" className="boton boton-acento px-6">
            Ingresar
          </Link>
        </div>
      </header>

      <ul className="grid gap-2 text-tinta-suave sm:grid-cols-2">
        {FUNCIONES.map((f) => (
          <li key={f} className="flex gap-2">
            <span aria-hidden className="text-ok">
              ✓
            </span>
            {f}
          </li>
        ))}
      </ul>
    </main>
  );
}
