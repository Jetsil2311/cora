"use client";

import { useRef, type RefObject, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { limitarRecorte, rectRecorte, type Recorte } from "@/lib/camara";
import type { Camara } from "@/lib/usar-camara";
import { Boton, cx } from "./ui";

/**
 * Video en vivo dentro de un pozo cóncavo grande, con una línea fina de brillo
 * que marca el recorte cuadrado que ve la red. En modo «ajustar» el cuadrado se
 * arrastra, se redimensiona desde la esquina o con el teclado.
 */
export function PozoVideo({
  videoRef,
  camara,
  recorte,
  setRecorte,
  ajustando,
  tamEntrada,
  destello,
  vacio,
  className,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
  camara: Camara;
  recorte: Recorte;
  setRecorte: (r: Recorte, guardar?: boolean) => void;
  ajustando: boolean;
  tamEntrada: number;
  /** Cambia de valor para disparar un destello (obturador). */
  destello?: number;
  /** Contenido a mostrar en lugar del aviso por defecto cuando no hay cámara. */
  vacio?: ReactNode;
  className?: string;
}) {
  const { estado, error, dimensiones, encender } = camara;
  const marco = useRef<HTMLDivElement>(null);
  const arrastre = useRef<{ modo: "mover" | "tamano"; x: number; y: number; r: Recorte } | null>(null);
  const vw = dimensiones.ancho;
  const vh = dimensiones.alto;
  const { x, y, s } = rectRecorte(recorte, vw, vh);
  const encendida = estado === "encendida";

  const empezar = (modo: "mover" | "tamano", e: PointerEvent) => {
    if (!ajustando) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    arrastre.current = { modo, x: e.clientX, y: e.clientY, r: recorte };
  };

  const alPresionarCuadro = (e: PointerEvent) => empezar("mover", e);
  const alPresionarEsquina = (e: PointerEvent) => empezar("tamano", e);

  const mover = (e: PointerEvent) => {
    const a = arrastre.current;
    const caja = marco.current?.getBoundingClientRect();
    if (!a || !caja) return;
    const escala = caja.width / vw; // px de pantalla por px de video
    const dx = (e.clientX - a.x) / escala;
    const dy = (e.clientY - a.y) / escala;
    const corto = Math.min(vw, vh);
    const r =
      a.modo === "mover"
        ? { ...a.r, cx: a.r.cx + dx / vw, cy: a.r.cy + dy / vh }
        : { ...a.r, lado: a.r.lado + (dx + dy) / corto };
    setRecorte(limitarRecorte(r, vw, vh), false);
  };

  const soltar = () => {
    if (arrastre.current) setRecorte(limitarRecorte(recorte, vw, vh), true);
    arrastre.current = null;
  };

  const teclado = (e: KeyboardEvent) => {
    if (!ajustando) return;
    const paso = e.shiftKey ? 0.05 : 0.01;
    let r = recorte;
    if (e.key === "ArrowLeft") r = { ...r, cx: r.cx - paso };
    else if (e.key === "ArrowRight") r = { ...r, cx: r.cx + paso };
    else if (e.key === "ArrowUp") r = { ...r, cy: r.cy - paso };
    else if (e.key === "ArrowDown") r = { ...r, cy: r.cy + paso };
    else if (e.key === "+" || e.key === "=") r = { ...r, lado: r.lado + paso * 2 };
    else if (e.key === "-" || e.key === "_") r = { ...r, lado: r.lado - paso * 2 };
    else return;
    e.preventDefault();
    setRecorte(limitarRecorte(r, vw, vh), true);
  };

  return (
    <div className={cx("rounded-[2rem] bg-surface p-2.5 shadow-well sm:p-3", className)}>
      <div
        ref={marco}
        className="relative overflow-hidden rounded-[1.6rem] bg-surface"
        style={{ aspectRatio: `${vw} / ${vh}` }}
      >
        <video
          ref={videoRef}
          muted
          playsInline
          autoPlay
          aria-label="Video en vivo de la cámara"
          className={cx("absolute inset-0 h-full w-full object-fill transition-opacity duration-300", encendida ? "opacity-100" : "opacity-0")}
        />

        {encendida && (
          <div
            role={ajustando ? "group" : undefined}
            tabIndex={ajustando ? 0 : -1}
            aria-label={
              ajustando
                ? "Recorte. Flechas para moverlo, más y menos para cambiar su tamaño; con Shift el paso es mayor."
                : undefined
            }
            onKeyDown={teclado}
            onPointerDown={alPresionarCuadro}
            onPointerMove={mover}
            onPointerUp={soltar}
            onPointerCancel={soltar}
            className={cx(
              "recorte-mascara absolute rounded-xl",
              ajustando ? "cursor-move touch-none" : "pointer-events-none",
            )}
            style={{
              left: `${(x / vw) * 100}%`,
              top: `${(y / vh) * 100}%`,
              width: `${(s / vw) * 100}%`,
              height: `${(s / vh) * 100}%`,
            }}
          >
            <span className="absolute top-2 left-2 rounded-full bg-ink/60 px-2.5 py-1 text-[0.62rem] font-semibold tracking-[0.14em] text-shine uppercase">
              Recorte {tamEntrada}×{tamEntrada} · solo la placa
            </span>
            {ajustando && (
              <span
                onPointerDown={alPresionarEsquina}
                onPointerMove={mover}
                onPointerUp={soltar}
                onPointerCancel={soltar}
                aria-hidden="true"
                className="absolute -right-3 -bottom-3 size-7 cursor-nwse-resize touch-none rounded-full bg-surface shadow-raised-sm"
              />
            )}
          </div>
        )}

        {destello ? (
          <div key={destello} className="pointer-events-none absolute inset-0 bg-shine opacity-0 motion-safe:animate-flash" />
        ) : null}

        {!encendida && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center">
            {vacio ?? (
              <div className="max-w-sm space-y-4">
                <p className="text-lg font-semibold text-ink">
                  {estado === "abriendo"
                    ? "Abriendo la cámara…"
                    : estado === "sin-soporte"
                      ? "Sin cámara en este navegador"
                      : "La cámara está apagada"}
                </p>
                <p className="text-sm text-ink-soft">
                  {error ??
                    "Abre DroidCam en el celular y su cliente en la laptop; el celular aparece como una webcam más."}
                </p>
                {estado !== "sin-soporte" && (
                  <Boton variante="primario" onClick={() => encender()} disabled={estado === "abriendo"}>
                    Encender cámara
                  </Boton>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Selector de cámara en una pastilla cóncava. */
export function SelectorCamara({ camara }: { camara: Camara }) {
  const { camaras, deviceId, encender, estado } = camara;
  if (camaras.length < 2 || estado !== "encendida") return null;
  return (
    <label className="flex items-center gap-2 rounded-full bg-surface py-1 pr-2 pl-4 text-sm shadow-pressed">
      <span className="text-ink-soft">Cámara</span>
      <select
        value={deviceId ?? ""}
        onChange={(e) => encender(e.target.value)}
        className="max-w-[12rem] cursor-pointer truncate rounded-full bg-surface py-1 font-semibold text-ink"
      >
        {camaras.map((c, i) => (
          <option key={c.deviceId} value={c.deviceId}>
            {c.label || `Cámara ${i + 1}`}
          </option>
        ))}
      </select>
    </label>
  );
}
