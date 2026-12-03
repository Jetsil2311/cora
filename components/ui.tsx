/**
 * Piezas reutilizables en neumorfismo plano. Sin colores crudos: solo tokens del
 * tema (bg-surface, text-ink, shadow-raised…) y las utilidades de globals.css.
 * Todo es la misma superficie; la profundidad sale de dos sombras suaves.
 */
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cx(...clases: (string | false | null | undefined)[]): string {
  return clases.filter(Boolean).join(" ");
}

/** Etiqueta de sección diminuta, en mayúsculas. */
export function Etiqueta({ children, className, as: As = "p" }: { children: ReactNode; className?: string; as?: "p" | "span" | "h2" | "h3" }) {
  return (
    <As className={cx("text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-ink-soft", className)}>
      {children}
    </As>
  );
}

/** Panel elevado grande. */
export function Placa({ className, children, ...resto }: ComponentProps<"section">) {
  return (
    <section className={cx("rounded-[2.25rem] bg-surface p-5 shadow-raised-lg sm:p-7", className)} {...resto}>
      {children}
    </section>
  );
}

/** Pozo hundido. `chico` usa la sombra hundida corta, para piezas pequeñas. */
export function Pozo({ className, children, chico, ...resto }: ComponentProps<"div"> & { chico?: boolean }) {
  return (
    <div className={cx("rounded-3xl bg-surface", chico ? "shadow-pressed" : "shadow-well", className)} {...resto}>
      {children}
    </div>
  );
}

type Variante = "primario" | "base";
type Tamano = "sm" | "md" | "lg";

const TAMANOS: Record<Tamano, string> = {
  sm: "px-4 py-2 text-sm",
  md: "px-6 py-3 text-base",
  lg: "px-8 py-4 text-lg",
};

function clasesBoton(variante: Variante, tamano: Tamano, className?: string) {
  return cx(
    "neu-btn inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap",
    variante === "primario" && "neu-btn-primario",
    TAMANOS[tamano],
    className,
  );
}

export function Boton({
  variante = "base",
  tamano = "md",
  className,
  type = "button",
  ...resto
}: ComponentProps<"button"> & { variante?: Variante; tamano?: Tamano }) {
  return <button type={type} className={clasesBoton(variante, tamano, className)} {...resto} />;
}

export function BotonEnlace({
  variante = "base",
  tamano = "md",
  className,
  ...resto
}: ComponentProps<typeof Link> & { variante?: Variante; tamano?: Tamano }) {
  return <Link className={clasesBoton(variante, tamano, className)} {...resto} />;
}

/** Enlace de descarga directa con aspecto de botón. */
export function BotonDescarga({
  variante = "base",
  tamano = "md",
  className,
  ...resto
}: ComponentProps<"a"> & { variante?: Variante; tamano?: Tamano }) {
  return <a className={clasesBoton(variante, tamano, className)} {...resto} />;
}

/** Tarjeta de cifra: elevada y plana, número en tinta y etiqueta suave. */
export function Cifra({
  valor,
  unidad,
  titulo,
  nota,
  className,
}: {
  valor: string;
  unidad?: string;
  titulo: string;
  nota?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("rounded-3xl bg-surface px-5 py-4 shadow-raised", className)}>
      <Etiqueta>{titulo}</Etiqueta>
      <p className="mt-1 flex items-baseline gap-1 text-ink">
        <span className="text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">{valor}</span>
        {unidad && <span className="text-lg text-ink-soft">{unidad}</span>}
      </p>
      {nota && <p className="mt-1 text-sm text-ink-soft">{nota}</p>}
    </div>
  );
}

/** Pista hundida con relleno plano. valor en 0…1. */
export function Barra({
  valor,
  relleno = "bg-accent",
  alto = "h-4",
  className,
  etiqueta,
}: {
  valor: number;
  relleno?: string;
  alto?: string;
  className?: string;
  etiqueta?: string;
}) {
  const pct = Math.max(0, Math.min(1, valor)) * 100;
  return (
    <div
      className={cx("relative overflow-hidden rounded-full bg-surface p-[3px] shadow-well", alto, className)}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      aria-label={etiqueta}
    >
      <div
        className={cx(relleno, "h-full rounded-full transition-[width] duration-200 ease-out")}
        style={{ width: `max(${pct}%, ${pct > 0 ? "0.6rem" : "0px"})` }}
      />
    </div>
  );
}

/** LED en un zócalo hundido: apagado es un disco elevado neutro, encendido un relleno plano. */
export function Led({
  encendido,
  relleno = "bg-organic",
  className,
  titulo,
}: {
  encendido: boolean;
  relleno?: string;
  className?: string;
  titulo?: string;
}) {
  return (
    <span className={cx("inline-grid size-6 shrink-0 place-items-center rounded-full bg-surface shadow-pressed", className)} title={titulo}>
      <span className={cx("size-3 rounded-full transition-colors duration-200", encendido ? relleno : "bg-surface shadow-raised-sm")} />
    </span>
  );
}

/** Ficha hundida pequeña (hashes, tamaños, metas). */
export function Chip({ className, children, ...resto }: ComponentProps<"span">) {
  return (
    <span className={cx("inline-flex items-center rounded-full bg-surface px-3 py-1 text-xs text-ink-soft shadow-pressed", className)} {...resto}>
      {children}
    </span>
  );
}

/** Marcador plano de clase o estado: un círculo de color que acompaña siempre a un texto. */
export function Marca({ relleno, className }: { relleno: string; className?: string }) {
  return <span aria-hidden="true" className={cx("inline-block size-2.5 shrink-0 rounded-full", relleno, className)} />;
}

/** Encabezado de página: etiqueta pequeña, título grande y bajada. */
export function Encabezado({ etiqueta, titulo, children }: { etiqueta: string; titulo: string; children?: ReactNode }) {
  return (
    <header className="max-w-3xl motion-safe:animate-entrar">
      <Etiqueta>{etiqueta}</Etiqueta>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight text-ink sm:text-5xl">{titulo}</h1>
      {children && <div className="mt-3 max-w-[65ch] text-lg text-ink-soft text-pretty">{children}</div>}
    </header>
  );
}

/** Aviso en un pozo, con un marcador de estado y el texto en tinta. */
export function Aviso({ relleno = "bg-warn", titulo, children, className }: { relleno?: string; titulo?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cx("flex gap-3 rounded-3xl bg-surface px-5 py-4 text-ink shadow-well", className)} role="note">
      <Marca relleno={relleno} className="mt-1.5" />
      <div className="min-w-0">
        {titulo && <p className="font-semibold">{titulo}</p>}
        <div className="text-sm text-ink-soft">{children}</div>
      </div>
    </div>
  );
}
