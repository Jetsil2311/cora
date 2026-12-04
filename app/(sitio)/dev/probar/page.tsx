import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Probar } from "./probar";

export const metadata: Metadata = {
  title: "Probar la red (dev)",
  robots: { index: false, follow: false },
};

/**
 * Página temporal, solo para `npm run dev`: compara la red del sitio con Colab
 * usando /dev/prueba_96.png. En `npm run build` / producción responde 404.
 * No está en la navegación. Bórrala (app/dev/) cuando ya no haga falta.
 */
export default function PaginaProbar() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <Probar />;
}
