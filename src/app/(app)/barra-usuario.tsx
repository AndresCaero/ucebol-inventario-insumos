import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/dal";
import { ROLE_LABEL } from "@/lib/labels";
import { BotonSalir } from "./boton-salir";
import { Menu, type MenuItem } from "./menu";

const COMUN: MenuItem[] = [
  { href: "/panel", label: "Panel" },
  { href: "/existencias", label: "Existencias" },
  { href: "/salidas", label: "Salidas" },
  { href: "/entradas", label: "Entradas" },
  { href: "/traslados", label: "Traslados" },
  { href: "/ajustes", label: "Ajustes" },
  { href: "/kardex", label: "Kardex" },
  { href: "/alertas", label: "Alertas" },
  { href: "/reportes", label: "Reportes" },
  { href: "/insumos", label: "Insumos" },
  { href: "/catalogos", label: "Catálogos" },
];

const MENU: Record<string, MenuItem[]> = {
  RESPONSABLE: COMUN,
  AUDITORIA: COMUN,
  ADMINISTRACION: [...COMUN, { href: "/almacenes", label: "Almacenes" }, { href: "/usuarios", label: "Usuarios" }],
};

export async function BarraUsuario() {
  const session = await getSession();
  if (!session) redirect("/ingresar");
  const role = (session.user as { role?: string }).role ?? "RESPONSABLE";

  return (
    <div className="flex items-end justify-between gap-2">
      <Menu items={MENU[role] ?? COMUN} />
      <div className="flex shrink-0 items-center gap-1 pb-1">
        <Link
          href="/cuenta"
          className="inline-flex min-h-10 flex-col justify-center rounded-md px-2 text-right text-sm leading-tight text-tinta-suave no-underline hover:bg-banco"
        >
          <span className="hidden md:inline">{session.user.name}</span>
          <span className="text-xs">
            <span className="md:hidden">Mi cuenta</span>
            <span className="hidden md:inline">{ROLE_LABEL[role] ?? role}</span>
          </span>
        </Link>
        <BotonSalir />
      </div>
    </div>
  );
}
