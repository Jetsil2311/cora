import { argmax, CLASES, NOMBRE, RELLENO, type Clase, type Probabilidades } from "@/lib/clases";
import type { Instantanea } from "@/lib/decision";
import type { InfoVacio } from "@/lib/vacio";
import { Barra, Chip, Marca, cx } from "../ui";

export const NOMBRE_TITULO: Record<Clase, string> = {
  organico: "Orgánico",
  inorganico: "Inorgánico",
  vacio: "Vacío",
};

/** Qué mostrar como resultado en este instante (comparte la lógica con /presentacion). */
export function leerResultado(inst: Instantanea, probs: Probabilidades | null) {
  const enCiclo = inst.estado === "decidir" || inst.estado === "mover" || inst.estado === "verificar";
  const atorado = inst.estado === "atorado";
  const vivo = probs ? argmax(probs) : null;
  const d = inst.decision;

  if (atorado) return { tipo: "atorado" as const, clase: null, confianza: null, duda: false };
  if (enCiclo && d) return { tipo: "decidido" as const, clase: d.clase as Clase, confianza: d.confianza, duda: d.duda };
  if (inst.estado === "cargar") return { tipo: "cargando" as const, clase: null, confianza: null, duda: false };
  if (vivo && probs) return { tipo: "vivo" as const, clase: vivo, confianza: probs[CLASES.indexOf(vivo)], duda: false };
  return { tipo: "sin-lectura" as const, clase: null, confianza: null, duda: false };
}

export const fmtPct = (x: number | null | undefined) => (x == null ? "--" : `${Math.round(x * 100)} %`);
export const fmtMs = (ms: number | null) => (ms == null ? "--" : `${ms < 10 ? ms.toFixed(1) : Math.round(ms)} ms`);

/** Resultado grande: clase, confianza, latencia y en qué punto del ciclo va. */
export function PantallaDecision({
  inst,
  probs,
  ms,
  simulada,
  vacio,
}: {
  inst: Instantanea;
  probs: Probabilidades | null;
  ms: number | null;
  simulada: boolean;
  /** Parecido con las fotos de la placa vacía; si decidió «vacío», se muestra en vez de la confianza. */
  vacio?: InfoVacio | null;
}) {
  const r = leerResultado(inst, probs);
  const porParecido = r.tipo === "vivo" && r.clase === "vacio" && vacio?.esVacio && vacio.similitud != null;
  const texto =
    r.tipo === "atorado"
      ? "Atorado"
      : r.tipo === "cargando"
        ? "Cargando"
        : r.clase
          ? NOMBRE_TITULO[r.clase]
          : "Sin objeto";
  const marca = r.tipo === "atorado" ? "bg-warn" : r.clase ? RELLENO[r.clase] : null;
  const estadoTexto =
    r.tipo === "decidido"
      ? r.duda
        ? "Decidido por duda: va a inorgánico"
        : "Decidido: el servo inclina la placa"
      : r.tipo === "atorado"
        ? "El objeto no cayó: retíralo a mano"
        : r.tipo === "vivo"
          ? inst.estado === "espera"
            ? "Lectura en vivo: placa vacía"
            : "Lectura en vivo: analizando el objeto"
          : r.tipo === "cargando"
            ? "Cargando la red neuronal"
            : "Esperando la primera imagen";

  return (
    <div className="@container min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cx(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
            r.tipo === "decidido" ? "bg-accent/12 text-accent-ink" : "bg-sunken text-ink-soft",
          )}
        >
          {r.tipo === "decidido" ? "Decisión" : "Lectura en vivo"}
        </span>
        {simulada && <Chip>Entrada simulada</Chip>}
        {r.duda && <span className="rounded-full bg-warn px-2.5 py-1 text-xs font-semibold text-on-warn">Duda</span>}
      </div>
      <p
        className={cx(
          "mt-4 flex min-w-0 items-center gap-[0.3em] leading-none font-semibold tracking-tight transition-colors duration-200",
          "text-[clamp(2rem,13cqw,3.75rem)]",
          r.tipo === "decidido" || r.tipo === "atorado" ? "text-ink" : "text-ink-soft",
        )}
        aria-live="polite"
      >
        {marca && <Marca relleno={marca} className="size-[0.32em]" />}
        <span className="min-w-0 truncate">{texto}</span>
      </p>
      <p className="mt-3 text-sm text-ink-soft">{estadoTexto}</p>
      <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line">
        <div className="bg-surface px-4 py-3">
          <dt className="text-xs font-medium text-ink-soft">{porParecido ? "Parecido a placa vacía" : "Confianza"}</dt>
          <dd className="mt-0.5 text-xl font-semibold text-ink tabular-nums">
            {fmtPct(porParecido ? vacio!.similitud : r.confianza)}
          </dd>
        </div>
        <div className="bg-surface px-4 py-3">
          <dt className="text-xs font-medium text-ink-soft">Tiempo por imagen</dt>
          <dd className="mt-0.5 text-xl font-semibold text-ink tabular-nums">{simulada ? "Sin red" : fmtMs(ms)}</dd>
        </div>
      </dl>
    </div>
  );
}

/**
 * Probabilidad de cada clase, con la marca del umbral sobre orgánico. Si hay
 * referencias de vacío, una fila más con el parecido a la placa vacía y su umbral.
 */
export function BarrasConfianza({
  probs,
  umbral,
  vacio,
}: {
  probs: Probabilidades | null;
  umbral: number;
  vacio?: InfoVacio | null;
}) {
  return (
    <>
    <ul className="space-y-4">
      {CLASES.map((c, i) => {
        const v = probs?.[i] ?? 0;
        return (
          <li key={c} className="min-w-0">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 font-medium text-ink">
                <Marca relleno={RELLENO[c]} />
                {NOMBRE_TITULO[c]}
              </span>
              <span className="font-mono font-medium text-ink tabular-nums">{probs ? `${Math.round(v * 100)} %` : "0 %"}</span>
            </div>
            <div className="relative mt-2">
              <Barra valor={v} relleno={RELLENO[c]} etiqueta={`Probabilidad de ${NOMBRE[c]}`} />
              {c === "organico" && (
                <span
                  className="pointer-events-none absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 rounded-full bg-ink"
                  style={{ left: `${umbral * 100}%` }}
                  title={`Umbral para orgánico: ${umbral.toFixed(2)}`}
                  aria-hidden="true"
                />
              )}
            </div>
          </li>
        );
      })}
    </ul>
    {vacio?.similitud != null && <BarraParecidoVacio info={vacio} />}
    </>
  );
}

/** Parecido con las fotos de la placa vacía (similitud coseno) y la marca del umbral. */
export function BarraParecidoVacio({ info }: { info: InfoVacio }) {
  const s = Math.max(0, info.similitud ?? 0);
  return (
    <div className="mt-5 border-t border-line pt-4">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="flex items-center gap-2 font-medium text-ink">
          <Marca relleno={RELLENO.vacio} />
          Parecido a placa vacía
        </span>
        <span className="font-mono font-medium text-ink tabular-nums">{s.toFixed(3)}</span>
      </div>
      <div className="relative mt-2">
        <Barra valor={s} relleno={RELLENO.vacio} etiqueta="Parecido con las fotos de la placa vacía" />
        <span
          className="pointer-events-none absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 rounded-full bg-ink"
          style={{ left: `${info.umbral * 100}%` }}
          title={`Umbral de vacío: ${info.umbral.toFixed(2)}`}
          aria-hidden="true"
        />
      </div>
      <p className="mt-2 text-xs text-ink-soft">
        {info.esVacio
          ? "Todas las zonas se parecen a la placa vacía."
          : "Alguna zona no se parece a la placa vacía: decide la red."}{" "}
        Umbral{" "}
        <span className="font-mono tabular-nums">{info.umbral.toFixed(2)}</span>
      </p>
    </div>
  );
}
