/**
 * Se vuelve a montar en cada navegación (a diferencia del layout): cada
 * pantalla entra con un deslizamiento corto. Ver `.aparece` en globals.css.
 */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="aparece">{children}</div>;
}
