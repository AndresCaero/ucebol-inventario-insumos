import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Inventario de insumos · Clínica UCEBOL",
    template: "%s · Insumos UCEBOL",
  },
  description:
    "Entradas por compra con lote y vencimiento, salidas por ficha de caja con el lote que vence primero, kardex y alertas de la Clínica UCEBOL.",
};

export const viewport: Viewport = {
  themeColor: "#17252a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-BO" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
