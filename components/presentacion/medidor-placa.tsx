"use client";

import { useSyncExternalStore, type RefObject } from "react";
import { CENTRO, INCLINACION, type PlacaVirtual } from "@/lib/simulador";
import { cx } from "../ui";

/** Ángulo del servo (espejo del Arduino o placa simulada), a 60 cuadros por segundo. */
export function useAnguloPlaca(placaRef: RefObject<PlacaVirtual>) {
  return useSyncExternalStore(
    (fn) => placaRef.current.suscribir(fn),
    () => placaRef.current.leerAngulo(),
    () => CENTRO,
  );
}

const PX = 100; // eje de la placa
const PY = 40;
const LARGO = 62; // media placa
const R_ARCO = 66;

/** Punto del arco de recorrido a `grados` de la horizontal, del lado `lado` (+1 derecha, −1 izquierda). */
function punto(grados: number, lado: 1 | -1) {
  const r = (grados * Math.PI) / 180;
  return `${(PX + lado * R_ARCO * Math.cos(r)).toFixed(1)} ${(PY + lado * R_ARCO * Math.sin(r)).toFixed(1)}`;
}

/**
 * Vista lateral del bote en SVG: la placa gira sobre su eje y el compartimento
 * hacia el que se inclina se ilumina con el color de su clase.
 */
export function MedidorPlaca({ angulo, className }: { angulo: number; className?: string }) {
  const giro = angulo - CENTRO; // negativo: hacia orgánico (izquierda)
  const haciaOrganico = giro < -INCLINACION * 0.5;
  const haciaInorganico = giro > INCLINACION * 0.5;

  return (
    <svg viewBox="0 0 200 122" className={cx("block h-full w-full", className)} role="img" aria-label={`Placa inclinada ${giro} grados`}>
      {/* recorrido posible de cada extremo: ±35° */}
      <path
        d={`M ${punto(-INCLINACION, 1)} A ${R_ARCO} ${R_ARCO} 0 0 1 ${punto(INCLINACION, 1)}`}
        className="stroke-line-strong"
        fill="none"
        strokeWidth={1.2}
        strokeDasharray="2 4"
      />
      <path
        d={`M ${punto(-INCLINACION, -1)} A ${R_ARCO} ${R_ARCO} 0 0 1 ${punto(INCLINACION, -1)}`}
        className="stroke-line-strong"
        fill="none"
        strokeWidth={1.2}
        strokeDasharray="2 4"
      />
      {/* compartimentos */}
      <path
        d="M12 82 V118 H94 V82"
        className={cx("transition-[fill,stroke] duration-300", haciaOrganico ? "fill-organic/25 stroke-organic" : "fill-transparent stroke-line-strong")}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <path
        d="M106 82 V118 H188 V82"
        className={cx(
          "transition-[fill,stroke] duration-300",
          haciaInorganico ? "fill-inorganic/25 stroke-inorganic" : "fill-transparent stroke-line-strong",
        )}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <text x={53} y={106} textAnchor="middle" className="fill-ink-soft text-[10px] font-medium">
        Orgánico
      </text>
      <text x={147} y={106} textAnchor="middle" className="fill-ink-soft text-[10px] font-medium">
        Inorgánico
      </text>
      {/* placa */}
      <g transform={`rotate(${giro} ${PX} ${PY})`}>
        <rect x={PX - LARGO} y={PY - 3} width={LARGO * 2} height={6} rx={3} className="fill-ink" />
      </g>
      <circle cx={PX} cy={PY} r={6} className="fill-surface stroke-ink" strokeWidth={2} />
    </svg>
  );
}
