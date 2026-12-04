"use client";

/**
 * Video de demostración para /presentacion: un botón siempre visible en la barra y una
 * ventana superpuesta con el video. Abrirla no toca la demo: la cámara, la red y el
 * Arduino siguen corriendo detrás y nada se desmonta.
 *
 * Se cierra con Esc, con la X, con un clic fuera, con el mismo botón o con la tecla V.
 * Al cerrar, el video se pausa y el foco vuelve al botón.
 */
import { PlayCircle, X } from "@phosphor-icons/react/ssr";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Boton, clasesBoton, cx } from "@/components/ui";
import { VIDEO_DEMO } from "@/lib/sitio";

const ID = "video-demo";
const TECLA = "v";

/** Capas: la ventana cubre toda la pantalla; el botón queda encima para poder cerrarla. */
const CAPA_VENTANA = "z-40";
const CAPA_BOTON = "z-50";

const PROPORCION = VIDEO_DEMO.ancho / VIDEO_DEMO.alto;

const ENFOCABLES ="button:not([disabled]), [href], video[controls], [tabindex]:not([tabindex='-1'])";

/** Keyboard Lock API (Chrome y Edge). No está en los tipos del DOM. */
type Teclado = { lock?: (teclas?: string[]) => Promise<void>; unlock?: () => void };

function esCampoDeTexto(destino: EventTarget | null) {
  return destino instanceof HTMLElement && !!destino.closest("input, select, textarea, [contenteditable]:not([contenteditable='false'])");
}

export type VideoDemo = ReturnType<typeof useVideoDemo>;

export function useVideoDemo() {
  const [abierto, setAbierto] = useState(false);
  // La ventana se monta con la primera señal de intención (pasar el mouse por el botón,
  // enfocarlo o abrirla) y ya no se desmonta: el video llega en búfer y conserva su posición.
  const [montado, setMontado] = useState(false);

  const preparar = useCallback(() => setMontado(true), []);
  const cerrar = useCallback(() => setAbierto(false), []);
  const alternar = useCallback(() => {
    setMontado(true);
    setAbierto((a) => !a);
  }, []);

  // Atajo: V abre y cierra.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== TECLA || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (esCampoDeTexto(e.target)) return;
      e.preventDefault();
      alternar();
    };
    // En captura, para que funcione también con el foco en los controles del video.
    window.addEventListener("keydown", tecla, true);
    return () => window.removeEventListener("keydown", tecla, true);
  }, [alternar]);

  return { abierto, montado, preparar, alternar, cerrar };
}

/** Botón chico de la barra. Nunca se esconde, ni con los controles ocultos en pantalla completa. */
export function BotonVideoDemo({ video, className }: { video: VideoDemo; className?: string }) {
  const { abierto, montado, preparar, alternar } = video;
  const botonRef = useRef<HTMLButtonElement>(null);

  // Al cerrar la ventana, el foco vuelve a este botón.
  const estabaAbierto = useRef(false);
  useEffect(() => {
    if (estabaAbierto.current && !abierto) botonRef.current?.focus({ preventScroll: true });
    estabaAbierto.current = abierto;
  }, [abierto]);

  return (
    <button
      ref={botonRef}
      type="button"
      onClick={alternar}
      onPointerEnter={preparar}
      onFocus={preparar}
      aria-haspopup="dialog"
      aria-expanded={abierto}
      aria-controls={montado ? ID : undefined}
      aria-keyshortcuts="V"
      title={abierto ? "Cerrar el video (V)" : "Ver el video de demostración (V)"}
      className={cx(
        clasesBoton("base", "sm"),
        "relative pointer-fine:pr-2",
        CAPA_BOTON,
        abierto && "border-accent/60 text-accent-ink",
        className,
      )}
    >
      {abierto ? (
        <X size={18} weight="bold" aria-hidden="true" />
      ) : (
        <PlayCircle size={18} weight="fill" className="text-accent" aria-hidden="true" />
      )}
      {/* Entre lg y xl la barra va justa: queda el icono y el nombre solo para lectores de pantalla. */}
      <span className="lg:max-xl:sr-only">Video demo</span>
      {/* aria-keyshortcuts ya anuncia la tecla; el dibujo es solo para quien mira. */}
      <Tecla oculta className="hidden pointer-fine:inline-grid">
        V
      </Tecla>
    </button>
  );
}

/** Tecla dibujada. La clase de display la pone quien la usa. */
function Tecla({ children, className, oculta }: { children: string; className?: string; oculta?: boolean }) {
  return (
    <kbd
      aria-hidden={oculta || undefined}
      className={cx(
        "h-5 min-w-5 place-items-center rounded-md border border-line bg-sunken px-1 font-mono text-[11px] leading-none font-semibold text-ink-soft",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

/** Ventana con el video. Va dentro de la raíz de /presentacion para heredar su tema. */
export const VentanaVideoDemo = memo(function VentanaVideoDemo({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // Solo cierra un clic que empezó y terminó en el fondo (arrastrar la barra del video
  // y soltar afuera no cuenta).
  const pulsoEnFondo = useRef(false);

  useEffect(() => {
    const v = videoRef.current;
    if (!abierto) {
      v?.pause();
      return;
    }

    cerrarRef.current?.focus({ preventScroll: true });
    if (v) {
      if (v.ended) v.currentTime = 0;
      void v.play().catch(() => undefined);
    }

    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      onCerrar();
    };
    // En captura: los controles nativos del video se quedan con las teclas que les llegan.
    window.addEventListener("keydown", tecla, true);

    // En el teléfono la presentación se desplaza: el fondo no debe moverse detrás.
    const raiz = document.documentElement;
    const desborde = raiz.style.overflow;
    raiz.style.overflow = "hidden";

    // En pantalla completa, Esc primero cierra el video en vez de salir de ella (Chrome y Edge).
    const teclado = (navigator as Navigator & { keyboard?: Teclado }).keyboard;
    teclado?.lock?.(["Escape"]).catch(() => undefined);

    return () => {
      window.removeEventListener("keydown", tecla, true);
      raiz.style.overflow = desborde;
      teclado?.unlock?.();
    };
  }, [abierto, onCerrar]);

  // Foco atrapado: dos guardias invisibles devuelven el Tab al otro extremo de la ventana.
  const enfocables = () => Array.from(panelRef.current?.querySelectorAll<HTMLElement>(ENFOCABLES) ?? []);
  const alPrimero = () => enfocables()[0]?.focus();
  const alUltimo = () => enfocables().at(-1)?.focus();

  return (
    <div
      className={cx(
        "fixed inset-0 grid place-items-center overflow-y-auto overscroll-contain bg-negro/70 p-3 backdrop-blur-sm sm:p-6 motion-safe:animate-aparecer",
        CAPA_VENTANA,
      )}
      hidden={!abierto}
      onPointerDown={(e) => {
        pulsoEnFondo.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (pulsoEnFondo.current && e.target === e.currentTarget) onCerrar();
      }}
    >
      <span tabIndex={0} onFocus={alUltimo} className="sr-only" data-guardia-foco="" />
      <div
        ref={panelRef}
        id={ID}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${ID}-titulo`}
        aria-describedby={`${ID}-detalle`}
        className="w-full min-w-0 rounded-tarjeta border border-line bg-surface p-2 shadow-flotante sm:p-2.5 motion-safe:animate-abrir"
        // En pantallas bajas el ancho lo limita la altura: el video completo cabe sin desplazar.
        style={{ maxWidth: `min(100rem, calc((100dvh - 11rem) * ${PROPORCION}))` }}
      >
        <div className="flex items-start justify-between gap-4 px-2.5 pt-1.5 pb-3 sm:px-3">
          <div className="min-w-0">
            <h2 id={`${ID}-titulo`} className="text-base leading-tight font-semibold tracking-tight text-ink sm:text-lg">
              Demostración del bote clasificador
            </h2>
            <p id={`${ID}-detalle`} className="mt-1 text-sm text-ink-soft">
              Animación en SolidWorks: caen dos cubos y el servo inclina la placa hacia el compartimento inorgánico u orgánico.
            </p>
          </div>
          <Boton
            ref={cerrarRef}
            tamano="icono"
            variante="fantasma"
            onClick={onCerrar}
            aria-label="Cerrar video"
            title="Cerrar (Esc)"
            className="-mt-0.5 -mr-1.5 shrink-0"
          >
            <X size={18} weight="bold" aria-hidden="true" />
          </Boton>
        </div>

        <div className="overflow-hidden rounded-xl bg-sunken ring-1 ring-line">
          <video
            ref={videoRef}
            src={VIDEO_DEMO.src}
            poster={VIDEO_DEMO.poster}
            width={VIDEO_DEMO.ancho}
            height={VIDEO_DEMO.alto}
            muted
            playsInline
            controls
            preload="auto"
            aria-label="Video de demostración del bote clasificador"
            className="block h-auto w-full"
            style={{ aspectRatio: PROPORCION }}
          >
            Este navegador no puede reproducir el video.
          </video>
        </div>

        <p className="hidden items-center gap-1.5 px-2.5 pt-2.5 pb-1 text-xs text-ink-soft pointer-fine:flex sm:px-3">
          <Tecla className="inline-grid">Esc</Tecla> o <Tecla className="inline-grid">V</Tecla> para cerrar
        </p>
      </div>
      <span tabIndex={0} onFocus={alPrimero} className="sr-only" data-guardia-foco="" />
    </div>
  );
});
