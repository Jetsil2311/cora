"use client";

import { Camera, VideoCamera } from "@phosphor-icons/react/ssr";
import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import { limitarRecorte, rectRecorte, type Recorte } from "@/lib/camara";
import type { Camara } from "@/lib/usar-camara";
import { Boton, cx } from "./ui";

/**
 * Video en vivo con el recorte cuadrado que ve la red. En modo «ajustar» el
 * cuadro se arrastra, se cambia de tamaño desde la esquina o con el teclado.
 *
 * `variante="escenario"` (para /presentacion): sin rótulo de 96×96, con
 * esquinas de visor y una línea de escaneo mientras la red analiza.
 */
export function PozoVideo({
  videoRef,
  camara,
  recorte,
  setRecorte,
  ajustando = false,
  tamEntrada,
  destello,
  vacio,
  className,
  variante = "normal",
  analizando = false,
  colorVisor,
  llenar = false,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
  camara: Camara;
  recorte: Recorte;
  setRecorte: (r: Recorte, guardar?: boolean) => void;
  ajustando?: boolean;
  tamEntrada: number;
  /** Cambia de valor para disparar un destello (obturador). */
  destello?: number;
  /** Contenido a mostrar en lugar del aviso por defecto cuando no hay cámara. */
  vacio?: ReactNode;
  className?: string;
  variante?: "normal" | "escenario";
  /** Escenario: muestra la línea de escaneo dentro del recorte. */
  analizando?: boolean;
  /** Escenario: clase de color del visor (por ejemplo, "text-organic"). */
  colorVisor?: string;
  /** Ocupa todo el alto disponible en lugar de respetar la proporción del video. */
  llenar?: boolean;
}) {
  const { estado, error, dimensiones, encender } = camara;
  const marco = useRef<HTMLDivElement>(null);
  const arrastre = useRef<{ modo: "mover" | "tamano"; x: number; y: number; r: Recorte } | null>(null);
  const vw = dimensiones.ancho;
  const vh = dimensiones.alto;
  const { x, y, s } = rectRecorte(recorte, vw, vh);
  const encendida = estado === "encendida";
  const escenario = variante === "escenario";

  const empezar = (modo: "mover" | "tamano", e: PointerEvent) => {
    if (!ajustando) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    arrastre.current = { modo, x: e.clientX, y: e.clientY, r: recorte };
  };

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
    <div
      className={cx(
        "relative min-w-0 overflow-hidden bg-negro",
        escenario ? "rounded-tarjeta" : "rounded-xl",
        llenar && "grid h-full place-items-center [container-type:size]",
        className,
      )}
    >
      <div
        ref={marco}
        className={cx("relative", !llenar && "w-full")}
        style={{
          aspectRatio: `${vw} / ${vh}`,
          // «contain»: el cuadro más grande que cabe completo en el contenedor
          ...(llenar ? { width: `min(100cqw, calc(100cqh * ${vw / vh}))` } : null),
        }}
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
              ajustando ? "Zona de análisis. Flechas: mover. Más y menos: tamaño. Con Shift, pasos grandes." : undefined
            }
            onKeyDown={teclado}
            onPointerDown={(e) => empezar("mover", e)}
            onPointerMove={mover}
            onPointerUp={soltar}
            onPointerCancel={soltar}
            className={cx(
              "absolute",
              escenario ? "" : "recorte-mascara rounded-lg",
              ajustando ? "cursor-move touch-none" : "pointer-events-none",
            )}
            style={{
              left: `${(x / vw) * 100}%`,
              top: `${(y / vh) * 100}%`,
              width: `${(s / vw) * 100}%`,
              height: `${(s / vh) * 100}%`,
            }}
          >
            {escenario ? (
              <Visor analizando={analizando} color={colorVisor} />
            ) : (
              <span className="absolute top-2 left-2 rounded-full bg-negro/65 px-2.5 py-1 text-[0.7rem] font-medium text-blanco backdrop-blur-sm">
                Zona de análisis · {tamEntrada}×{tamEntrada} px
              </span>
            )}
            {ajustando && (
              <span
                onPointerDown={(e) => empezar("tamano", e)}
                onPointerMove={mover}
                onPointerUp={soltar}
                onPointerCancel={soltar}
                aria-hidden="true"
                className="absolute -right-2.5 -bottom-2.5 size-6 cursor-nwse-resize touch-none rounded-full border-2 border-blanco bg-accent-strong shadow-boton"
              />
            )}
          </div>
        )}

        {destello ? (
          <div key={destello} className="pointer-events-none absolute inset-0 bg-blanco opacity-0 motion-safe:animate-flash" />
        ) : null}

        {!encendida && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-blanco">
            {vacio ?? (
              <div className="flex max-w-sm flex-col items-center gap-4">
                <span className="grid size-14 place-items-center rounded-full bg-blanco/10" aria-hidden="true">
                  {estado === "abriendo" ? (
                    <span className="size-6 rounded-full border-2 border-blanco/30 border-t-blanco motion-safe:animate-girar" />
                  ) : (
                    <VideoCamera size={28} weight="duotone" />
                  )}
                </span>
                <div className="space-y-1.5">
                  <p className="text-lg font-semibold">
                    {estado === "abriendo"
                      ? "Abriendo la cámara"
                      : estado === "sin-soporte"
                        ? "Cámara no disponible en este navegador"
                        : estado === "error"
                          ? "La cámara no respondió"
                          : "Cámara apagada"}
                  </p>
                  {error && <p className="text-sm text-blanco/75">{error}</p>}
                </div>
                {estado !== "sin-soporte" && estado !== "abriendo" && (
                  <Boton variante="primario" onClick={() => encender()}>
                    <Camera size={18} weight="bold" aria-hidden="true" />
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

/** Esquinas de visor y línea de escaneo del escenario. */
function Visor({ analizando, color = "text-blanco" }: { analizando: boolean; color?: string }) {
  const esquina = "absolute size-[18%] max-h-14 max-w-14 border-current";
  return (
    <div className={cx("absolute inset-0 transition-colors duration-300", color)} aria-hidden="true">
      <span className={cx(esquina, "top-0 left-0 rounded-tl-xl border-t-[3px] border-l-[3px]")} />
      <span className={cx(esquina, "top-0 right-0 rounded-tr-xl border-t-[3px] border-r-[3px]")} />
      <span className={cx(esquina, "bottom-0 left-0 rounded-bl-xl border-b-[3px] border-l-[3px]")} />
      <span className={cx(esquina, "right-0 bottom-0 rounded-br-xl border-r-[3px] border-b-[3px]")} />
      {analizando && (
        <span className="absolute inset-x-[6%] top-0 h-full overflow-hidden">
          <span className="block h-full w-full motion-safe:animate-escanear">
            <span className="block h-0.5 w-full rounded-full bg-current opacity-80 shadow-[0_0_14px_2px_currentColor]" />
          </span>
        </span>
      )}
    </div>
  );
}

/** Selector de cámara (solo aparece con dos o más cámaras). */
export function SelectorCamara({ camara, className }: { camara: Camara; className?: string }) {
  const { camaras, deviceId, encender, estado } = camara;
  if (camaras.length < 2 || estado !== "encendida") return null;
  return (
    <label
      className={cx(
        "flex h-9 min-w-0 items-center gap-2 rounded-full border border-line-strong bg-surface pr-2 pl-3.5 text-sm shadow-boton",
        className,
      )}
    >
      <Camera size={16} weight="bold" className="shrink-0 text-ink-soft" aria-hidden="true" />
      <span className="sr-only">Cámara</span>
      <select
        value={deviceId ?? ""}
        onChange={(e) => encender(e.target.value)}
        className="min-w-0 max-w-[14rem] cursor-pointer truncate bg-transparent py-1 font-medium text-ink outline-none"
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
