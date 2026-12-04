import Link from "next/link";
import { Logotipo } from "@/components/logo";
import { BarraSuperior } from "@/components/navegacion";
import { RUTA_PRESENTACION, RUTAS, SITIO } from "@/lib/sitio";

export default function LayoutSitio({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#contenido"
        className="boton sr-only h-10 bg-surface px-4 text-sm text-ink ring-1 ring-line focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Saltar al contenido
      </a>
      <BarraSuperior />
      <main id="contenido" className="mx-auto w-full max-w-7xl flex-1 px-4 pt-8 pb-20 sm:px-6 sm:pt-12 lg:px-8">
        {children}
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[minmax(0,1fr)_auto] lg:px-8">
          <div className="max-w-sm space-y-3">
            <Logotipo />
            <p className="text-sm text-ink-soft">
              {SITIO.lema}. Proyecto para {SITIO.evento}. Las imágenes de la cámara se procesan en tu navegador y no se
              suben a ningún servidor.
            </p>
          </div>
          <nav aria-label="Pie de página">
            <ul className="grid grid-cols-2 gap-x-10 gap-y-2 text-sm">
              {RUTAS.map((r) => (
                <li key={r.href}>
                  <Link href={r.href} className="text-ink-soft hover:text-ink">
                    {r.texto}
                  </Link>
                </li>
              ))}
              <li>
                <Link href={RUTA_PRESENTACION} className="text-ink-soft hover:text-ink">
                  Presentación
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </footer>
    </div>
  );
}
