import type { CifraMostrada } from "@/lib/tarjeta";
import { cx } from "./ui";

/** Las tres cifras del modelo en una sola franja: qué mide, el número y si ya está medido. */
export function TiraCifras({ cifras, className }: { cifras: CifraMostrada[]; className?: string }) {
  return (
    <dl
      className={cx(
        "grid overflow-hidden rounded-tarjeta border border-line bg-surface shadow-tarjeta md:grid-cols-3",
        className,
      )}
    >
      {cifras.map((c, i) => (
        <div key={c.titulo} className={cx("min-w-0 p-6 sm:p-7", i > 0 && "border-t border-line md:border-t-0 md:border-l")}>
          <dt className="flex items-center justify-between gap-3 text-sm font-medium text-ink">
            {c.titulo}
            <span
              className={cx(
                "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                c.medido ? "bg-organic/12 text-organic-ink" : "bg-sunken text-ink-soft",
              )}
            >
              {c.medido ? "Medido" : "Meta"}
            </span>
          </dt>
          <dd className="mt-4">
            <span className="font-mono text-5xl font-semibold tracking-tight text-ink tabular-nums">{c.valor}</span>
            <span className="ml-1.5 text-lg text-ink-soft">{c.unidad}</span>
          </dd>
          <dd className="mt-2 text-sm text-ink-soft">{c.nota}</dd>
        </div>
      ))}
    </dl>
  );
}
