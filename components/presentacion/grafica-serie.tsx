import { CLASES, type Probabilidades } from "@/lib/clases";
import { LECTURAS_EN_SERIE } from "@/lib/usar-demo";
import { cx } from "../ui";

const TRAZO: Record<(typeof CLASES)[number], string> = {
  organico: "stroke-organic",
  inorganico: "stroke-inorganic",
  vacio: "stroke-empty",
};
const AREA: Record<(typeof CLASES)[number], string> = {
  organico: "fill-organic/15",
  inorganico: "fill-inorganic/15",
  vacio: "fill-transparent",
};

/**
 * Probabilidad de cada clase en las últimas lecturas (12 s a 5 por segundo).
 * La línea punteada es el umbral para orgánico.
 */
export function GraficaSerie({ serie, umbral, className }: { serie: Probabilidades[]; umbral: number; className?: string }) {
  const W = 300;
  const H = 100;
  const n = LECTURAS_EN_SERIE;
  const x = (i: number) => ((i + (n - serie.length)) / (n - 1)) * W;
  const y = (v: number) => H - v * H;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className={cx("block h-full w-full overflow-visible", className)}
      role="img"
      aria-label="Probabilidad de cada clase en los últimos 12 segundos"
    >
      {[0.25, 0.5, 0.75].map((v) => (
        <line key={v} x1={0} x2={W} y1={y(v)} y2={y(v)} className="stroke-line" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      ))}
      <line
        x1={0}
        x2={W}
        y1={y(umbral)}
        y2={y(umbral)}
        className="stroke-ink-soft"
        strokeWidth={1}
        strokeDasharray="4 4"
        vectorEffect="non-scaling-stroke"
      />
      {serie.length > 1 &&
        CLASES.map((c, k) => {
          const puntos = serie.map((p, i) => `${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(" ");
          return (
            <g key={c}>
              <polygon points={`${x(0).toFixed(1)},${H} ${puntos} ${x(serie.length - 1).toFixed(1)},${H}`} className={AREA[c]} />
              <polyline
                points={puntos}
                fill="none"
                className={TRAZO[c]}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </g>
          );
        })}
    </svg>
  );
}
