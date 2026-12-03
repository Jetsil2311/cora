"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { Marca, cx } from "./ui";

/** Interruptor: pista hundida; encendido es relleno plano de acento. La perilla siempre es elevada y neutra. */
export function Interruptor({
  activo,
  alCambiar,
  etiqueta,
  descripcion,
  disabled,
}: {
  activo: boolean;
  alCambiar: (v: boolean) => void;
  etiqueta: string;
  descripcion?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <label className={cx("flex items-center justify-between gap-4", disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer")}>
      <span className="min-w-0">
        <span className="block font-semibold text-ink">{etiqueta}</span>
        {descripcion && <span className="block text-sm text-ink-soft">{descripcion}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={activo}
        aria-label={etiqueta}
        disabled={disabled}
        onClick={() => alCambiar(!activo)}
        className={cx(
          "relative h-8 w-14 shrink-0 rounded-full transition-colors duration-150 disabled:cursor-not-allowed",
          activo ? "bg-accent" : "bg-surface shadow-well",
        )}
      >
        <span
          className={cx(
            "absolute top-1 left-1 size-6 rounded-full bg-surface shadow-raised-sm transition-transform duration-150 ease-out",
            activo && "translate-x-6",
          )}
        />
      </button>
    </label>
  );
}

/** Control segmentado: pista hundida; el segmento elegido es relleno plano de acento. Navegable con flechas. */
export function Segmentado<T extends string>({
  opciones,
  valor,
  alCambiar,
  etiqueta,
  className,
  tamano = "md",
}: {
  /** `marca`: relleno de clase para un marcador junto a la etiqueta (identidad, nunca solo). */
  opciones: readonly { id: T; nombre: ReactNode; marca?: string }[];
  valor: T;
  alCambiar: (v: T) => void;
  etiqueta: string;
  className?: string;
  tamano?: "sm" | "md";
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const actual = opciones.findIndex((o) => o.id === valor);

  const teclado = (e: KeyboardEvent) => {
    const paso = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!paso) return;
    e.preventDefault();
    const sig = (actual + paso + opciones.length) % opciones.length;
    alCambiar(opciones[sig].id);
    refs.current[sig]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={etiqueta}
      onKeyDown={teclado}
      className={cx("flex gap-1 rounded-full bg-surface p-1.5 shadow-well", className)}
    >
      {opciones.map((o, i) => {
        const elegido = o.id === valor;
        return (
          <button
            key={o.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={elegido}
            tabIndex={elegido ? 0 : -1}
            onClick={() => alCambiar(o.id)}
            className={cx(
              "flex flex-1 items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-colors duration-150",
              tamano === "sm" ? "px-3 py-1.5 text-sm" : "px-4 py-2.5",
              elegido ? "bg-accent text-on-accent" : "text-ink-soft hover:text-ink",
            )}
          >
            {o.marca && <Marca relleno={o.marca} />}
            {o.nombre}
          </button>
        );
      })}
    </div>
  );
}
