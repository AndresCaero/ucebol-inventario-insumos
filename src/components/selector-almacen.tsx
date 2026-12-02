import Link from "next/link";

/**
 * Pestañas de almacén (enlaces GET, funcionan sin JavaScript). `extra` agrega
 * otros parámetros de la URL que se deben conservar.
 */
export function SelectorAlmacen({
  ruta,
  almacenes,
  actual,
  extra = {},
  todos,
}: {
  ruta: string;
  almacenes: { id: string; name: string; active: boolean }[];
  actual: string;
  extra?: Record<string, string>;
  /** Si se pasa, agrega la pestaña "Todos" con este valor. */
  todos?: string;
}) {
  const href = (almacen: string) => `${ruta}?${new URLSearchParams({ ...extra, almacen }).toString()}`;
  const opciones = [...(todos ? [{ id: todos, name: "Todos", active: true }] : []), ...almacenes];
  return (
    <nav aria-label="Almacén" className="flex flex-wrap gap-2">
      {opciones.map((a) => {
        const activo = a.id === actual;
        return (
          <Link
            key={a.id}
            href={href(a.id)}
            aria-current={activo ? "page" : undefined}
            className={`boton min-h-10 px-4 text-sm ${activo ? "boton-primario" : "boton-linea"}`}
          >
            {a.name}
            {!a.active && <span className="text-xs font-normal opacity-80">(inactivo)</span>}
          </Link>
        );
      })}
    </nav>
  );
}
