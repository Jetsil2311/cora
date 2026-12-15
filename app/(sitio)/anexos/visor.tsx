"use client";

/**
 * Piezas interactivas de /anexos:
 * - Visor: ventana (<dialog> nativo) para ver una imagen en grande y pasar con ← →.
 * - Ampliable: miniatura que abre el visor con su grupo de imágenes.
 * - ComparadorGiro: la placa a -35°, 0° y +35°, en vista isométrica o lateral.
 * - SelectorPlanos: elige una pieza y muestra sus 4 hojas.
 */
import { ArrowSquareOut, CaretLeft, CaretRight, X } from "@phosphor-icons/react/ssr";
import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Segmentado } from "@/components/controles";
import { cx } from "@/components/ui";
import { ANGULOS, hojas, imagenGiro, PIEZAS, type Imagen, type VistaGiro } from "@/lib/anexos";

type Abrir = (grupo: Imagen[], indice: number) => void;
const ContextoVisor = createContext<Abrir>(() => {});

export function Visor({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [grupo, setGrupo] = useState<Imagen[]>([]);
  const [i, setI] = useState(0);

  const abrir = useCallback<Abrir>((g, indice) => {
    setGrupo(g);
    setI(indice);
    ref.current?.showModal();
  }, []);

  const mover = useCallback((paso: number) => setI((x) => (grupo.length ? (x + paso + grupo.length) % grupo.length : 0)), [grupo.length]);

  const actual = grupo[i];
  const varias = grupo.length > 1;

  return (
    <ContextoVisor value={abrir}>
      {children}
      <dialog
        ref={ref}
        aria-label={actual?.titulo ?? "Imagen"}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") mover(1);
          if (e.key === "ArrowLeft") mover(-1);
        }}
        onClick={(e) => {
          // Clic en el fondo (fuera de la tarjeta) cierra.
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(1200px,calc(100vw-2rem))] max-w-none overscroll-contain rounded-tarjeta border border-line bg-surface p-0 text-ink shadow-flotante backdrop:bg-ink/60 open:motion-safe:animate-abrir"
      >
        {actual && (
          <figure className="flex max-h-[calc(100dvh-2rem)] flex-col">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
              <figcaption className="min-w-0 truncate text-sm font-medium">
                {actual.titulo}
                {varias && (
                  <span className="ml-2 font-normal text-ink-soft tabular-nums">
                    {i + 1} de {grupo.length}
                  </span>
                )}
              </figcaption>
              <div className="flex shrink-0 items-center gap-1">
                <a href={actual.src} target="_blank" rel="noreferrer" className="boton h-9 gap-1.5 px-3 text-sm text-ink-soft hover:bg-sunken hover:text-ink">
                  <ArrowSquareOut size={16} weight="bold" aria-hidden="true" />
                  <span className="hidden sm:inline">Original</span>
                  <span className="sr-only sm:hidden">Abrir original</span>
                </a>
                <button
                  type="button"
                  autoFocus
                  onClick={() => ref.current?.close()}
                  className="boton size-9 text-ink-soft hover:bg-sunken hover:text-ink"
                  aria-label="Cerrar"
                >
                  <X size={18} weight="bold" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="relative grid min-h-0 flex-1 place-items-center bg-sunken p-2 sm:p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={actual.src}
                src={actual.src}
                alt={actual.alt}
                width={actual.ancho}
                height={actual.alto}
                className="h-auto max-h-[calc(100dvh-8rem)] w-auto max-w-full rounded-lg bg-surface object-contain"
              />
              {varias && (
                <>
                  <button
                    type="button"
                    onClick={() => mover(-1)}
                    className="boton absolute top-1/2 left-3 size-10 -translate-y-1/2 border border-line bg-surface/90 text-ink shadow-boton hover:bg-surface"
                    aria-label="Imagen anterior"
                  >
                    <CaretLeft size={18} weight="bold" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => mover(1)}
                    className="boton absolute top-1/2 right-3 size-10 -translate-y-1/2 border border-line bg-surface/90 text-ink shadow-boton hover:bg-surface"
                    aria-label="Imagen siguiente"
                  >
                    <CaretRight size={18} weight="bold" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
          </figure>
        )}
      </dialog>
    </ContextoVisor>
  );
}

/** Miniatura que abre el visor. `pie` va debajo, fuera de la imagen. */
export function Ampliable({
  grupo,
  indice = 0,
  className,
  claseImagen,
  pie,
  prioridad,
}: {
  grupo: Imagen[];
  indice?: number;
  className?: string;
  claseImagen?: string;
  pie?: ReactNode;
  prioridad?: boolean;
}) {
  const abrir = use(ContextoVisor);
  const img = grupo[indice];
  return (
    <figure className={cx("min-w-0", className)}>
      <button
        type="button"
        onClick={() => abrir(grupo, indice)}
        className="group block w-full overflow-hidden rounded-xl bg-sunken ring-1 ring-line transition-[box-shadow] duration-150 ring-inset hover:ring-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        aria-label={`Ampliar: ${img.titulo}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={img.mini}
          alt={img.alt}
          width={img.ancho}
          height={img.alto}
          loading={prioridad ? "eager" : "lazy"}
          decoding="async"
          className={cx(
            "h-auto w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.02]",
            claseImagen,
          )}
        />
      </button>
      {pie && <figcaption className="mt-2 text-sm text-ink-soft">{pie}</figcaption>}
    </figure>
  );
}

export function ComparadorGiro() {
  const [vista, setVista] = useState<VistaGiro>("Iso");
  const grupo = ANGULOS.map((a) => imagenGiro(a.id, vista));
  return (
    <div>
      <Segmentado
        etiqueta="Vista del giro"
        tamano="sm"
        valor={vista}
        alCambiar={setVista}
        opciones={[
          { id: "Iso", nombre: "Isométrica" },
          { id: "Lateral", nombre: "Lateral" },
        ]}
        className="w-full sm:w-72"
      />
      <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-4">
        {grupo.map((img, i) => (
          <Ampliable
            key={img.src}
            grupo={grupo}
            indice={i}
            claseImagen="aspect-[1293/795]"
            pie={<span className="font-mono text-ink tabular-nums">{ANGULOS[i].nombre}</span>}
          />
        ))}
      </div>
    </div>
  );
}

export function SelectorPlanos() {
  const [id, setId] = useState<string>(PIEZAS[0].id);
  const pieza = PIEZAS.find((p) => p.id === id)!;
  const grupo = hojas(pieza.id, pieza.nombre);
  const lista = useRef<HTMLDivElement>(null);

  // Al cambiar de pieza, la píldora elegida queda a la vista en la tira con desplazamiento.
  useEffect(() => {
    lista.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [id]);

  return (
    <div className="grid gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <div
        ref={lista}
        role="radiogroup"
        aria-label="Pieza"
        className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0"
        onKeyDown={(e) => {
          const paso = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
          if (!paso) return;
          e.preventDefault();
          const k = (PIEZAS.findIndex((p) => p.id === id) + paso + PIEZAS.length) % PIEZAS.length;
          setId(PIEZAS[k].id);
          requestAnimationFrame(() => lista.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
        }}
      >
        {PIEZAS.map((p) => {
          const elegida = p.id === id;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={elegida}
              tabIndex={elegida ? 0 : -1}
              onClick={() => setId(p.id)}
              className={cx(
                "flex shrink-0 snap-start items-center gap-3 rounded-full px-3.5 py-2 text-left text-sm transition-[background-color,color,box-shadow] duration-150",
                elegida ? "bg-surface text-ink shadow-boton ring-1 ring-line" : "text-ink-soft hover:bg-sunken hover:text-ink",
              )}
            >
              <span className={cx("font-mono text-xs tabular-nums", elegida ? "text-accent-ink" : "text-ink-soft")}>{p.id.slice(-2)}</span>
              <span className="whitespace-nowrap">{p.nombre}</span>
            </button>
          );
        })}
      </div>

      <div className="min-w-0">
        <p className="font-mono text-sm text-ink">{pieza.id}</p>
        <p className="text-sm text-ink-soft">PLA, cotas en mm, proyección de primer diedro. Toca una hoja para verla completa.</p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4">
          {grupo.map((img, i) => (
            <Ampliable key={img.src} grupo={grupo} indice={i} claseImagen="aspect-[2338/1653] bg-surface" pie={`Hoja ${i + 1}`} />
          ))}
        </div>
      </div>
    </div>
  );
}
