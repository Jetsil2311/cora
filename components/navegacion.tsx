"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { RUTAS } from "@/lib/sitio";
import { cx } from "./ui";

/** Navegación: una pista hundida plana; la ruta activa es una pieza elevada plana. */
export function Navegacion() {
  const ruta = usePathname();
  return (
    <nav aria-label="Principal" className="neu-scroll -my-1 w-full overflow-x-auto py-1 sm:w-auto">
      <ul className="flex min-w-max justify-between gap-1 rounded-full bg-surface p-1.5 shadow-well sm:w-max">
        {RUTAS.map((r) => {
          const activa = r.href === "/" ? ruta === "/" : ruta?.startsWith(r.href);
          return (
            <li key={r.href} className={r.href === "/" ? "hidden sm:block" : undefined}>
              <Link
                href={r.href}
                aria-current={activa ? "page" : undefined}
                className={cx(
                  "block rounded-full px-2.5 py-1.5 text-[0.8rem] font-semibold transition-[box-shadow,color] duration-150 sm:px-4 sm:text-sm",
                  activa ? "bg-surface text-ink shadow-raised-sm" : "text-ink-soft hover:text-ink",
                )}
              >
                {r.texto}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
