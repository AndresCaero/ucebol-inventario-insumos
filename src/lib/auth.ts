import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/db";

export const auth = betterAuth({
  appName: "Inventario de insumos · Clínica UCEBOL",
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  // Orígenes extra permitidos, separados por comas (p. ej. la IP de la PC para probar en el celular)
  trustedOrigins: process.env.BETTER_AUTH_TRUSTED_ORIGINS?.split(",").map((o) => o.trim()).filter(Boolean),
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    // Sistema interno: las cuentas las crea Administración, nadie se registra solo.
    disableSignUp: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 días
    updateAge: 60 * 60 * 24, // renueva una vez al día
  },
  user: {
    additionalFields: {
      // El rol y el acceso nunca los elige el usuario (input: false).
      role: { type: "string", defaultValue: "RESPONSABLE", input: false },
      active: { type: "boolean", defaultValue: true, input: false },
    },
  },
  databaseHooks: {
    session: {
      create: {
        // Una cuenta sin acceso no puede abrir sesión, aunque la contraseña sea correcta.
        before: async (session) => {
          const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { active: true } });
          if (!user?.active) return false;
        },
      },
    },
  },
  plugins: [nextCookies()], // debe ir al final
});

export type Session = typeof auth.$Infer.Session;
