import { Check, Warning } from "@phosphor-icons/react/ssr";
import { ESTADOS_CICLO, type Instantanea } from "@/lib/decision";
import { cx } from "../ui";

/** Etapas del ciclo como fichas: hechas, actual (coral) y pendientes. «Atorado» se marca aparte. */
export function FilaEstados({ inst }: { inst: Instantanea }) {
  const atorado = inst.estado === "atorado";
  const actual = ESTADOS_CICLO.findIndex((e) => e.id === inst.estado);
  const pct = Math.round(inst.progreso * 100);

  return (
    <div className="min-w-0">
      <ol className="flex flex-wrap gap-2" aria-label="Etapas del ciclo">
        {ESTADOS_CICLO.map((e, i) => {
          const activo = i === actual;
          const hecho = !atorado && actual > 0 && (i === 0 || (actual > 1 && i < actual));
          return (
            <li
              key={e.id}
              aria-current={activo ? "step" : undefined}
              className={cx(
                "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors duration-200",
                activo
                  ? "border-accent/50 bg-accent/12 text-accent-ink"
                  : hecho
                    ? "border-line bg-surface text-ink"
                    : "border-line bg-sunken text-ink-faint",
              )}
            >
              {hecho && <Check size={14} weight="bold" className="text-ink-soft" aria-hidden="true" />}
              {activo && <span className="size-1.5 rounded-full bg-accent motion-safe:animate-latido" aria-hidden="true" />}
              <span className="text-ink-faint tabular-nums" aria-hidden="true">
                {i + 1}
              </span>
              {e.nombre}
            </li>
          );
        })}
        <li
          className={cx(
            "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-medium",
            atorado ? "border-warn bg-warn text-on-warn" : "border-dashed border-line-strong text-ink-faint",
          )}
          aria-current={atorado ? "step" : undefined}
        >
          <Warning size={14} weight="bold" aria-hidden="true" />
          Objeto atorado
        </li>
      </ol>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        <p className="min-w-0 text-ink" aria-live="polite">
          {inst.mensaje}
        </p>
        <span className="font-mono text-xs text-ink-soft tabular-nums">{pct} %</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
        <div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
