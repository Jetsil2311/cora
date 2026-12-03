import { argmax, CLASES, NOMBRE, NOMBRE_MAYUS, RELLENO, type Probabilidades } from "@/lib/clases";
import type { Instantanea } from "@/lib/decision";
import { Barra, Etiqueta, Marca, cx } from "../ui";

/**
 * Pantalla hundida grande con la decisión. La clase se marca con un relleno
 * plano junto a la palabra; el texto siempre va en tinta.
 */
export function PantallaDecision({
  inst,
  probs,
  ms,
  simulada,
}: {
  inst: Instantanea;
  probs: Probabilidades | null;
  ms: number | null;
  simulada: boolean;
}) {
  const enCiclo = inst.estado === "decidir" || inst.estado === "mover" || inst.estado === "verificar";
  const atorado = inst.estado === "atorado";
  const vivo = probs ? argmax(probs) : null;
  const d = inst.decision;

  let texto = "—";
  let marca: string | null = null;
  let sub = "Esperando la primera foto";
  let confianza: number | null = null;

  if (atorado) {
    texto = "ATORADO";
    marca = "bg-warn";
    sub = "Retira el objeto con la mano";
  } else if (enCiclo && d) {
    texto = NOMBRE_MAYUS[d.clase];
    marca = RELLENO[d.clase];
    confianza = d.confianza;
    sub = d.duda ? "La red no llegó al umbral: ante la duda, inorgánico" : "Decisión tomada";
  } else if (inst.estado === "cargar") {
    texto = "…";
    sub = "Cargando la red";
  } else if (vivo) {
    texto = NOMBRE_MAYUS[vivo];
    marca = RELLENO[vivo];
    confianza = probs![CLASES.indexOf(vivo)];
    sub = inst.estado === "espera" ? "En vivo · placa vacía" : "En vivo · mirando el objeto";
  }

  const decidido = enCiclo || atorado;

  return (
    <div className="@container relative min-w-0 rounded-[2rem] bg-surface px-5 py-6 text-center shadow-well sm:py-8">
      <div className="flex items-center justify-between gap-2">
        <Etiqueta as="span">Decisión</Etiqueta>
        <span className="flex gap-2">
          {simulada && (
            <span className="rounded-full bg-surface px-2.5 py-0.5 text-[0.65rem] font-semibold tracking-wider text-ink-soft uppercase shadow-pressed">
              Entrada simulada
            </span>
          )}
          {enCiclo && d?.duda && (
            <span className="rounded-full bg-warn px-2.5 py-0.5 text-[0.65rem] font-semibold tracking-wider text-ink uppercase">
              Duda
            </span>
          )}
        </span>
      </div>
      <p
        className={cx(
          "mt-3 flex items-center justify-center gap-[0.35em] font-semibold tracking-tight break-words transition-colors duration-200",
          "text-[clamp(1.6rem,12.5cqw,4.25rem)] leading-none",
          decidido ? "text-ink" : "text-ink-soft",
        )}
        aria-live="assertive"
      >
        {marca && <Marca relleno={marca} className="size-[0.32em]" />}
        <span className="min-w-0">{texto}</span>
      </p>
      <p className="mt-3 text-xs font-semibold tracking-[0.16em] text-ink-soft uppercase tabular-nums">
        Confianza {confianza != null ? `${Math.round(confianza * 100)} %` : "—"} ·{" "}
        {ms != null ? `${ms < 10 ? ms.toFixed(1) : Math.round(ms)} ms` : simulada ? "sin red" : "— ms"}
      </p>
      <p className="mt-1 text-sm text-ink-soft">{sub}</p>
    </div>
  );
}

/** Tres pistas hundidas con relleno plano por clase: orgánico, inorgánico y vacío. */
export function BarrasConfianza({ probs, umbral }: { probs: Probabilidades | null; umbral: number }) {
  return (
    <ul className="space-y-3.5">
      {CLASES.map((c, i) => {
        const v = probs?.[i] ?? 0;
        return (
          <li key={c} className="grid grid-cols-[6.5rem_1fr_3.5rem] items-center gap-3">
            <span className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Marca relleno={RELLENO[c]} />
              {NOMBRE[c]}
            </span>
            <div className="relative">
              <Barra valor={v} relleno={RELLENO[c]} etiqueta={`Probabilidad de ${NOMBRE[c]}`} />
              {c === "organico" && (
                <span
                  className="pointer-events-none absolute -top-1 -bottom-1 w-0.5 rounded-full bg-ink"
                  style={{ left: `${umbral * 100}%` }}
                  title={`Umbral ${umbral.toFixed(2)}`}
                  aria-hidden="true"
                />
              )}
            </div>
            <span className="text-right text-sm font-semibold text-ink tabular-nums">{probs ? `${Math.round(v * 100)} %` : "—"}</span>
          </li>
        );
      })}
    </ul>
  );
}
