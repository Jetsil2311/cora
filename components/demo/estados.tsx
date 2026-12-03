import { ESTADOS_CICLO, type Instantanea } from "@/lib/decision";
import { Led, cx } from "../ui";

/** Los siete estados en fila: discos elevados neutros; el activo es relleno plano de acento. «Atorado» va aparte. */
export function FilaEstados({ inst }: { inst: Instantanea }) {
  const atorado = inst.estado === "atorado";
  return (
    <div>
      <ol className="grid grid-cols-7 gap-1 rounded-full bg-surface px-2 py-3 shadow-well sm:px-4" aria-label="Estados de la demostración">
        {ESTADOS_CICLO.map((e) => {
          const activo = inst.estado === e.id;
          return (
            <li key={e.id} className="flex flex-col items-center gap-2" aria-current={activo ? "step" : undefined}>
              <span
                className={cx(
                  "size-5 rounded-full transition-colors duration-200 sm:size-6",
                  activo ? "bg-accent" : "bg-surface shadow-raised-sm",
                )}
              />
              <span
                className={cx(
                  "text-center text-[0.62rem] leading-tight sm:text-xs",
                  activo ? "font-semibold text-ink" : "text-ink-soft",
                )}
              >
                {e.nombre}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span
          className={cx(
            "inline-flex items-center gap-2 rounded-full bg-surface py-1.5 pr-4 pl-1.5 text-sm shadow-pressed",
            atorado ? "font-semibold text-ink" : "text-ink-soft",
          )}
        >
          <Led encendido={atorado} relleno="bg-warn motion-safe:animate-latido" />
          Objeto atorado
        </span>
        <p className="min-w-0 flex-1 text-sm text-ink-soft" aria-live="polite">
          {inst.mensaje}
        </p>
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface p-0.5 shadow-pressed" aria-hidden="true">
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-200"
          style={{ width: `${Math.round(inst.progreso * 100)}%` }}
        />
      </div>
    </div>
  );
}
