"use client";

import { List, Presentation, X } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { RUTA_PRESENTACION, RUTAS } from "@/lib/sitio";
import { Logotipo } from "./logo";
import { BotonEnlace, cx } from "./ui";

function esActiva(href: string, ruta: string | null) {
  return href === "/" ? ruta === "/" : !!ruta?.startsWith(href);
}

/** Barra superior fija: marca, rutas y acceso a la presentación. En celular, menú desplegable. */
export function BarraSuperior() {
  const ruta = usePathname();
  const [abierto, setAbierto] = useState(false);
  const cerrar = () => setAbierto(false);

  return (
    <div className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-md supports-[backdrop-filter]:bg-canvas/75">
      <header className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="rounded-full" aria-label="Wi-Jean, inicio" onClick={cerrar}>
          <Logotipo />
        </Link>

        <nav aria-label="Principal" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {RUTAS.map((r) => {
              const activa = esActiva(r.href, ruta);
              return (
                <li key={r.href}>
                  <Link
                    href={r.href}
                    aria-current={activa ? "page" : undefined}
                    className={cx(
                      "block rounded-full px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors duration-150",
                      activa ? "bg-surface text-ink shadow-boton ring-1 ring-line" : "text-ink-soft hover:text-ink",
                    )}
                  >
                    {r.texto}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <BotonEnlace href={RUTA_PRESENTACION} tamano="sm" className="hidden sm:inline-flex">
            <Presentation size={18} weight="bold" aria-hidden="true" />
            Presentación
          </BotonEnlace>
          <button
            type="button"
            className="boton size-10 text-ink hover:bg-sunken lg:hidden"
            aria-expanded={abierto}
            aria-controls="menu-movil"
            aria-label={abierto ? "Cerrar menú" : "Abrir menú"}
            onClick={() => setAbierto((a) => !a)}
          >
            {abierto ? <X size={22} weight="bold" /> : <List size={22} weight="bold" />}
          </button>
        </div>
      </header>

      {abierto && (
        <nav id="menu-movil" aria-label="Principal" className="border-t border-line bg-canvas px-4 pt-2 pb-5 lg:hidden">
          <ul className="space-y-1">
            {RUTAS.map((r) => {
              const activa = esActiva(r.href, ruta);
              return (
                <li key={r.href}>
                  <Link
                    href={r.href}
                    onClick={cerrar}
                    aria-current={activa ? "page" : undefined}
                    className={cx(
                      "flex h-12 items-center rounded-xl px-4 text-base font-medium",
                      activa ? "bg-surface text-ink ring-1 ring-line" : "text-ink-soft",
                    )}
                  >
                    {r.texto}
                  </Link>
                </li>
              );
            })}
          </ul>
          <BotonEnlace href={RUTA_PRESENTACION} onClick={cerrar} variante="primario" className="mt-4 w-full">
            <Presentation size={18} weight="bold" aria-hidden="true" />
            Abrir presentación
          </BotonEnlace>
        </nav>
      )}
    </div>
  );
}
