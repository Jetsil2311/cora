"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { Marca, cx } from "./ui";

/** Interruptor: pista gris; encendido es coral. El rótulo describe qué pasa al encenderlo. */
export function Interruptor({
  activo,
  alCambiar,
  etiqueta,
  descripcion,
  disabled,
  className,
}: {
  activo: boolean;
  alCambiar: (v: boolean) => void;
  etiqueta: string;
  descripcion?: ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <label
      className={cx(
        "flex items-center justify-between gap-4",
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
        className,
      )}
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{etiqueta}</span>
        {descripcion && <span className="block text-xs text-ink-soft">{descripcion}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={activo}
        aria-label={etiqueta}
        disabled={disabled}
        onClick={() => alCambiar(!activo)}
        className={cx(
          "relative h-6 w-11 shrink-0 rounded-full transition-colors duration-150 disabled:cursor-not-allowed",
          activo ? "bg-accent-strong" : "bg-line-strong",
        )}
      >
        <span
          className={cx(
            "absolute top-0.5 left-0.5 size-5 rounded-full bg-blanco shadow-boton transition-transform duration-200 ease-suave",
            activo && "translate-x-5",
          )}
        />
      </button>
    </label>
  );
}

/**
 * Control segmentado: una pista gris; el segmento elegido es una pieza clara.
 * Navegable con flechas. En pantallas angostas puede pasar a rejilla con `className`.
 */
export function Segmentado<T extends string>({
  opciones,
  valor,
  alCambiar,
  etiqueta,
  className,
  tamano = "md",
}: {
  /** `marca`: relleno de clase para un marcador junto al nombre (identidad, nunca solo). */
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
      className={cx("grid min-w-0 auto-cols-fr grid-flow-col gap-1 rounded-full bg-sunken p-1 ring-1 ring-line ring-inset", className)}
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
              "flex min-w-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-[background-color,color,box-shadow] duration-150",
              tamano === "sm" ? "h-8 px-3 text-sm" : "h-10 px-4 text-sm",
              elegido ? "bg-surface text-ink shadow-boton ring-1 ring-line" : "text-ink-soft hover:text-ink",
            )}
          >
            {o.marca && <Marca relleno={o.marca} />}
            <span className="truncate">{o.nombre}</span>
          </button>
        );
      })}
    </div>
  );
}
