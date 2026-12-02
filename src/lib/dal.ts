import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import type { Role } from "@/generated/prisma/enums";

/**
 * Capa de acceso a datos (DAL): único lugar donde se lee la sesión.
 * Con Cache Components, quien la use debe estar dentro de un <Suspense>.
 */
export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

export type SessionUser = { id: string; name: string; email: string; role: Role };

/** Exige sesión iniciada; si no, manda a /ingresar. */
export async function requireUser(): Promise<SessionUser> {
  const session = await getSession();
  const user = session?.user as (NonNullable<typeof session>["user"] & { role: Role; active?: boolean }) | undefined;
  // Sin sesión, o cuenta a la que Administración le quitó el acceso.
  if (!user || user.active === false) redirect("/ingresar");
  return user;
}

/** Exige uno de los roles indicados; si no, manda al panel. */
export async function requireRole(...roles: Role[]) {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect("/panel");
  return user;
}

/** Cualquier persona con sesión (incluye Auditoría, que solo lee). */
export const requireStaff = () => requireRole("RESPONSABLE", "ADMINISTRACION", "AUDITORIA");
/** Quien puede registrar movimientos: Responsable de almacén y Administración. */
export const requireOperador = () => requireRole("RESPONSABLE", "ADMINISTRACION");
/** Solo Administración (almacenes y usuarios). */
export const requireAdmin = () => requireRole("ADMINISTRACION");

/** ¿Este rol puede registrar movimientos? (para mostrar u ocultar botones). */
export const canOperate = (role: Role) => role === "RESPONSABLE" || role === "ADMINISTRACION";
