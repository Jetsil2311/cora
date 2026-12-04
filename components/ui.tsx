/**
 * Piezas reutilizables de Wi-Jean. Sin colores crudos: solo tokens del tema
 * (bg-surface, text-ink, border-line…) y las utilidades de globals.css.
 *
 * Regla de forma: lo interactivo es cápsula, las tarjetas 20 px (rounded-tarjeta)
 * y los pozos internos 12 px (rounded-xl).
 */
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cx(...clases: (string | false | null | undefined)[]): string {
  return clases.filter(Boolean).join(" ");
}

/** Rótulo pequeño de un dato o un control (en tipo oración, no en mayúsculas). */
export function Etiqueta({
  children,
  className,
  as: As = "p",
  id,
}: {
  children: ReactNode;
  className?: string;
  as?: "p" | "span" | "h2" | "h3" | "dt" | "label";
  id?: string;
}) {
  return (
    <As id={id} className={cx("text-xs font-medium text-ink-soft", className)}>
      {children}
    </As>
  );
}

/** Tarjeta: superficie clara con filete y sombra tenue. */
export function Placa({ className, children, ...resto }: ComponentProps<"section">) {
  return (
    <section
      className={cx("min-w-0 rounded-tarjeta border border-line bg-surface p-5 shadow-tarjeta sm:p-6", className)}
      {...resto}
    >
      {children}
    </section>
  );
}

/** Pozo: zona hundida dentro de una tarjeta (video, listas, código). */
export function Pozo({ className, children, chico, ...resto }: ComponentProps<"div"> & { chico?: boolean }) {
  return (
    <div className={cx("min-w-0 bg-sunken", chico ? "rounded-lg" : "rounded-xl", className)} {...resto}>
      {children}
    </div>
  );
}

/** Encabezado de tarjeta: ícono, título, detalle opcional y acciones a la derecha. */
export function CabeceraTarjeta({
  icono,
  titulo,
  detalle,
  children,
  id,
  className,
  nivel = "h2",
}: {
  icono?: ReactNode;
  titulo: ReactNode;
  detalle?: ReactNode;
  children?: ReactNode;
  id?: string;
  className?: string;
  nivel?: "h2" | "h3";
}) {
  const H = nivel;
  return (
    <div className={cx("flex flex-wrap items-center justify-between gap-x-4 gap-y-3", className)}>
      <div className="flex min-w-0 items-center gap-3">
        {icono && (
          <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-canvas text-ink-soft" aria-hidden="true">
            {icono}
          </span>
        )}
        <div className="min-w-0">
          <H id={id} className="text-base font-semibold tracking-tight text-ink">
            {titulo}
          </H>
          {detalle && <p className="text-sm text-ink-soft">{detalle}</p>}
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

type Variante = "primario" | "base" | "fantasma";
type Tamano = "sm" | "md" | "lg" | "icono";

const TAMANOS: Record<Tamano, string> = {
  sm: "h-9 px-3.5 text-sm",
  md: "h-11 px-5 text-sm",
  lg: "h-12 px-6 text-base",
  icono: "size-9 text-sm",
};

const VARIANTES: Record<Variante, string> = {
  primario:
    "bg-accent-strong text-on-accent shadow-boton hover:bg-accent-ink aria-pressed:bg-ink aria-pressed:text-canvas",
  base:
    "border border-line-strong bg-surface text-ink shadow-boton hover:bg-sunken aria-pressed:border-accent/50 aria-pressed:bg-accent/12 aria-pressed:text-accent-ink",
  fantasma: "text-ink-soft hover:bg-sunken hover:text-ink aria-pressed:bg-accent/12 aria-pressed:text-accent-ink",
};

export function clasesBoton(variante: Variante = "base", tamano: Tamano = "md", className?: string) {
  return cx("boton", VARIANTES[variante], TAMANOS[tamano], className);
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

/** Cifra: rótulo, número grande y nota. `plano` la deja sin tarjeta (para tiras con divisores). */
export function Cifra({
  valor,
  unidad,
  titulo,
  nota,
  className,
  plano,
}: {
  valor: string;
  unidad?: string;
  titulo: string;
  nota?: ReactNode;
  className?: string;
  plano?: boolean;
}) {
  return (
    <div className={cx(!plano && "rounded-tarjeta border border-line bg-surface px-5 py-4 shadow-tarjeta", "min-w-0", className)}>
      <Etiqueta>{titulo}</Etiqueta>
      <p className="mt-1.5 flex items-baseline gap-1 text-ink">
        <span className="text-4xl font-semibold tracking-tight tabular-nums">{valor}</span>
        {unidad && <span className="text-lg font-medium text-ink-soft">{unidad}</span>}
      </p>
      {nota && <p className="mt-1 text-sm text-ink-soft">{nota}</p>}
    </div>
  );
}

/** Medidor: pista hundida con relleno. valor en 0…1. */
export function Barra({
  valor,
  relleno = "bg-accent",
  alto = "h-2.5",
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
      className={cx("relative min-w-0 overflow-hidden rounded-full bg-sunken ring-1 ring-line ring-inset", alto, className)}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      aria-label={etiqueta}
    >
      <div
        className={cx(relleno, "h-full origin-left rounded-full transition-[width] duration-200 ease-out")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/** Indicador luminoso: apagado es un punto gris; encendido, el color dado. */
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
    <span
      className={cx("inline-block size-2.5 shrink-0 rounded-full transition-colors duration-200", encendido ? relleno : "bg-line-strong", className)}
      title={titulo}
      aria-hidden={titulo ? undefined : true}
    />
  );
}

/** Ficha pequeña (tamaños, hashes, estados). */
export function Chip({ className, children, ...resto }: ComponentProps<"span">) {
  return (
    <span
      className={cx(
        "inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink-soft",
        className,
      )}
      {...resto}
    >
      {children}
    </span>
  );
}

/** Marcador de clase o estado: un círculo de color que siempre acompaña a un texto. */
export function Marca({ relleno, className }: { relleno: string; className?: string }) {
  return <span aria-hidden="true" className={cx("inline-block size-2.5 shrink-0 rounded-full", relleno, className)} />;
}

/** Encabezado de página: título, una línea de contexto y acciones opcionales. */
export function Encabezado({
  titulo,
  children,
  acciones,
  className,
}: {
  titulo: ReactNode;
  children?: ReactNode;
  acciones?: ReactNode;
  className?: string;
  /** Se conserva por compatibilidad; ya no se muestra. */
  etiqueta?: string;
}) {
  return (
    <header className={cx("flex flex-wrap items-end justify-between gap-x-8 gap-y-5 motion-safe:animate-entrar", className)}>
      <div className="min-w-0 max-w-3xl">
        <h1 className="text-3xl leading-[1.1] font-semibold tracking-tight text-ink sm:text-4xl">{titulo}</h1>
        {children && <div className="mt-3 max-w-[62ch] text-base text-ink-soft sm:text-lg">{children}</div>}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-3">{acciones}</div>}
    </header>
  );
}

/** Aviso con un título breve. `tono` cambia el tinte: cuidado (ámbar) o información (neutro). */
export function Aviso({
  relleno,
  tono = "cuidado",
  titulo,
  children,
  className,
  icono,
}: {
  /** Compatibilidad: si llega, se usa como marcador. */
  relleno?: string;
  tono?: "cuidado" | "info";
  titulo?: string;
  children: ReactNode;
  className?: string;
  icono?: ReactNode;
}) {
  return (
    <div
      className={cx(
        "flex gap-3 rounded-tarjeta border px-5 py-4 text-ink",
        tono === "cuidado" ? "border-warn/50 bg-warn/12" : "border-line bg-surface",
        className,
      )}
      role="note"
    >
      {icono ?? <Marca relleno={relleno ?? (tono === "cuidado" ? "bg-warn" : "bg-ink-soft")} className="mt-1.5" />}
      <div className="min-w-0 text-sm">
        {titulo && <p className="font-semibold">{titulo}</p>}
        <div className="text-ink-soft">{children}</div>
      </div>
    </div>
  );
}

/** Par rótulo / valor para lecturas pequeñas (latencia, backend, versión…). */
export function Dato({ titulo, children, className }: { titulo: string; children: ReactNode; className?: string }) {
  return (
    <div className={cx("min-w-0", className)}>
      <dt className="text-xs font-medium text-ink-soft">{titulo}</dt>
      <dd className="mt-0.5 truncate font-mono text-sm font-medium text-ink tabular-nums">{children}</dd>
    </div>
  );
}
