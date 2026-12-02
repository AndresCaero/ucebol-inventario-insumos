import type { Metadata } from "next";
import { Suspense } from "react";
import { BotonEstado } from "@/components/boton-estado";
import { FormularioSimple } from "@/components/formulario-simple";
import { Cargando, Chip, Encabezado, TablaCaja } from "@/components/ui";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/dal";
import { formatDateBo } from "@/lib/fechas";
import { ROLE_LABEL } from "@/lib/labels";
import { cambiarAcceso, crearUsuario, restablecerContrasena } from "./actions";
import { SelectorRol } from "./selector-rol";

export const metadata: Metadata = { title: "Usuarios" };

export default function UsuariosPage() {
  return (
    <>
      <Encabezado
        titulo="Usuarios"
        descripcion="Quién puede entrar al sistema. La responsable de almacén registra entradas, salidas, traslados y ajustes; Administración además maneja almacenes y usuarios; Auditoría solo mira."
      />
      <Suspense fallback={<Cargando />}>
        <Contenido />
      </Suspense>
    </>
  );
}

async function Contenido() {
  const me = await requireAdmin();
  const users = await prisma.user.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, email: true, role: true, active: true, createdAt: true },
  });
  return (
    <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
      <TablaCaja etiqueta="Usuarios">
        <table className="tabla">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Correo</th>
              <th>Rol</th>
              <th>Desde</th>
              <th>Acceso</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td className={u.active ? "" : "text-tinta-suave"}>
                  {u.name} {!u.active && <Chip>Sin acceso</Chip>}
                </td>
                <td className="break-all">{u.email}</td>
                <td>{u.id === me.id ? ROLE_LABEL[u.role] : <SelectorRol userId={u.id} role={u.role} nombre={u.name} />}</td>
                <td className="cifra">{formatDateBo(u.createdAt)}</td>
                <td>{u.id === me.id ? "—" : <BotonEstado activo={u.active} nombre={u.name} textos={["Quitar acceso", "Devolver acceso"]} accion={cambiarAcceso.bind(null, u.id)} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TablaCaja>
      <FormularioSimple
        titulo="Nuevo usuario"
        boton="Crear usuario"
        exito="Usuario creado. Pásele su correo y contraseña; la puede cambiar en «Mi cuenta»."
        accion={crearUsuario}
        campos={[
          { name: "name", label: "Nombre", required: true, ancho: "completo" },
          { name: "email", label: "Correo", type: "email", inputMode: "email", required: true, autoComplete: "off", ancho: "completo" },
          { name: "role", label: "Rol", required: true, options: ROLE_LABEL },
          { name: "password", label: "Contraseña (mín. 8)", type: "password", required: true, autoComplete: "new-password" },
        ]}
      />
      <div className="lg:col-start-2">
        <FormularioSimple
          titulo="Restablecer contraseña"
          boton="Asignar contraseña nueva"
          exito="Contraseña asignada. Pásela a la persona; sus sesiones abiertas se cerraron."
          accion={restablecerContrasena}
          campos={[
            {
              name: "userId",
              label: "Cuenta",
              required: true,
              ancho: "completo",
              options: Object.fromEntries(users.filter((u) => u.id !== me.id).map((u) => [u.id, `${u.name} · ${u.email}`])),
            },
            { name: "password", label: "Contraseña nueva (mín. 8)", type: "password", required: true, autoComplete: "new-password", ancho: "completo" },
          ]}
        />
      </div>
    </div>
  );
}
