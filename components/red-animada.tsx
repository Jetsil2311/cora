"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cx } from "./ui";

/**
 * Red neuronal ilustrativa para la portada: discos planos unidos por líneas
 * finas. La señal enciende capa por capa hasta una salida. Es una ilustración,
 * no el modelo exacto.
 */

const ANCHO = 800;
const ALTO = 400;

const CAPAS: { x: number; ys: number[] }[] = [
  { x: 90, ys: [90, 170, 250, 330] },
  { x: 290, ys: [55, 120, 185, 250, 315, 380].map((y) => y - 15) },
  { x: 480, ys: [80, 145, 210, 275, 340].map((y) => y - 10) },
  { x: 650, ys: [110, 200, 290] },
];

const SALIDAS = [{ nombre: "orgánico" }, { nombre: "inorgánico" }, { nombre: "vacío" }] as const;

type Nodo = { capa: number; i: number; x: number; y: number };
type Arista = { a: Nodo; b: Nodo; clave: string };

const NODOS: Nodo[][] = CAPAS.map((c, capa) => c.ys.map((y, i) => ({ capa, i, x: c.x, y })));
const ARISTAS: Arista[] = NODOS.slice(0, -1).flatMap((capa, k) =>
  capa.flatMap((a) => NODOS[k + 1].map((b) => ({ a, b, clave: `${k}-${a.i}-${b.i}` }))),
);

const PASO_MS = 460;
const SOSTENER_MS = 1500;

function elegir(n: number, cuantos: number, semilla: number): number[] {
  const idx = Array.from({ length: n }, (_, i) => i);
  // barajado determinista y sencillo
  let s = semilla * 9301 + 49297;
  for (let i = idx.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx.slice(0, cuantos).sort((a, b) => a - b);
}

export function RedAnimada({ className }: { className?: string }) {
  const [ciclo, setCiclo] = useState(0);
  const [fase, setFase] = useState(3);
  const [quieto, setQuieto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const actualizar = () => setQuieto(mq.matches);
    actualizar();
    mq.addEventListener("change", actualizar);
    return () => mq.removeEventListener("change", actualizar);
  }, []);

  useEffect(() => {
    if (quieto) return;
    let visible = true;
    const obs = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    if (raiz.current) obs.observe(raiz.current);
    let t: ReturnType<typeof setTimeout>;
    let f = 3;
    const avanzar = () => {
      if (visible && !document.hidden) {
        f = f >= 4 ? 0 : f + 1;
        if (f === 0) setCiclo((c) => c + 1);
        setFase(f);
      }
      t = setTimeout(avanzar, f === 4 ? SOSTENER_MS : PASO_MS);
    };
    t = setTimeout(avanzar, SOSTENER_MS);
    return () => {
      clearTimeout(t);
      obs.disconnect();
    };
  }, [quieto]);

  const ganadora = ciclo % 3;
  const activos = useMemo(() => {
    const capas: number[][] = [
      [0, 1, 2, 3],
      elegir(6, 3 + (ciclo % 2), ciclo + 1),
      elegir(5, 2 + ((ciclo + 1) % 2), ciclo + 7),
      [ganadora],
    ];
    return capas;
  }, [ciclo, ganadora]);

  // Capas encendidas hasta la fase actual (fase 4 = sostener el resultado)
  const hasta = quieto ? 3 : Math.min(fase, 3);
  const nodoActivo = (n: Nodo) => n.capa <= hasta && activos[n.capa].includes(n.i);
  const aristaEncendida = (e: Arista) => nodoActivo(e.a) && nodoActivo(e.b);

  return (
    <div ref={raiz} className={cx("@container relative aspect-[2/1] w-full", className)}>
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} className="absolute inset-0 h-full w-full" aria-hidden="true">
        {/* Conexiones: líneas finas y apagadas */}
        <g strokeLinecap="round" className="stroke-shade-soft">
          {ARISTAS.map((e) => (
            <line key={e.clave} x1={e.a.x} y1={e.a.y} x2={e.b.x} y2={e.b.y} strokeWidth={1.25} />
          ))}
        </g>
        {/* Conexiones encendidas: acento con poca opacidad, sin brillo */}
        <g strokeLinecap="round" className="stroke-accent">
          {ARISTAS.filter(aristaEncendida).map((e) => {
            const reciente = !quieto && e.b.capa === hasta && fase < 4;
            return (
              <line
                key={`a-${e.clave}`}
                x1={e.a.x}
                y1={e.a.y}
                x2={e.b.x}
                y2={e.b.y}
                strokeWidth={1.25}
                className={cx("transition-opacity duration-300", reciente || fase === 4 || quieto ? "opacity-45" : "opacity-25")}
              />
            );
          })}
        </g>
      </svg>

      {/* Nodos: discos elevados planos; los activos, relleno plano de acento */}
      {NODOS.flat().map((n) => {
        const on = nodoActivo(n);
        return (
          <span
            key={`${n.capa}-${n.i}`}
            className={cx(
              "absolute size-[max(12px,3cqw)] -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors duration-300",
              on ? "bg-accent" : "bg-surface shadow-raised-sm",
            )}
            style={{ left: `${(n.x / ANCHO) * 100}%`, top: `${(n.y / ALTO) * 100}%` }}
          />
        );
      })}

      {SALIDAS.map((s, i) => {
        const n = NODOS[3][i];
        const on = nodoActivo(n);
        return (
          <span
            key={s.nombre}
            className={cx(
              "absolute -translate-y-1/2 text-[max(11px,2.1cqw)] whitespace-nowrap transition-colors duration-300",
              on ? "font-semibold text-ink" : "text-ink-soft",
            )}
            style={{ left: `${((n.x + 26) / ANCHO) * 100}%`, top: `${(n.y / ALTO) * 100}%` }}
          >
            {s.nombre}
          </span>
        );
      })}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-between px-[2%] text-[max(9px,1.45cqw)] font-semibold tracking-[0.16em] text-ink-soft uppercase">
        <span>Imagen 96×96</span>
        <span className="hidden @sm:inline">
          MobileNetV2 · <span className="normal-case">α</span> 0.35
        </span>
        <span>3 salidas</span>
      </div>
    </div>
  );
}
