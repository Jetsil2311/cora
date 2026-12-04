"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { Clase, Probabilidades } from "@/lib/clases";
import { cx } from "../ui";

/**
 * Red neuronal animada para el escenario. Es una ilustración (no las neuronas
 * reales de MobileNetV2), pero responde a la lectura en vivo: las salidas
 * crecen con su probabilidad, la actividad baja con la placa vacía y los
 * pulsos de la última capa viajan hacia la clase que va ganando.
 *
 * Todo corre en un canvas con requestAnimationFrame, fuera del ciclo de React:
 * lee `probsRef` y `resaltadoRef` en cada cuadro.
 */

const CAPAS = [6, 9, 11, 9, 3];
const ROTULOS_CAPA = ["Píxeles", "Convoluciones", "", "Pooling", ""];
const SALIDAS: { clase: Clase; nombre: string; token: string }[] = [
  { clase: "organico", nombre: "Orgánico", token: "--color-organic" },
  { clase: "inorganico", nombre: "Inorgánico", token: "--color-inorganic" },
  { clase: "vacio", nombre: "Vacío", token: "--color-empty" },
];
const MAX_PULSOS = 180;
const DURACION_SALTO_S = 0.42;

type Nodo = { x: number; y: number; act: number; meta: number };
type Pulso = { capa: number; desde: number; hasta: number; t: number; vel: number };

/** Número pseudoaleatorio estable a partir de dos enteros. */
function ruido(a: number, b: number) {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function elegirPonderado(pesos: number[]) {
  const total = pesos.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < pesos.length; i++) {
    r -= pesos[i];
    if (r <= 0) return i;
  }
  return pesos.length - 1;
}

export function RedNeuronalEnVivo({
  probsRef,
  resaltadoRef,
  className,
}: {
  probsRef: RefObject<Probabilidades | null>;
  /** Clase decidida (anillo en su salida) o null. */
  resaltadoRef: RefObject<Clase | null>;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let ancho = 0;
    let alto = 0;
    let dpr = 1;
    let nodos: Nodo[][] = CAPAS.map((n) => Array.from({ length: n }, () => ({ x: 0, y: 0, act: 0.2, meta: 0.2 })));
    let pulsos: Pulso[] = [];
    let colores: Record<string, string> = {};
    let fuente = "sans-serif";
    let semillaPrevia = "";

    const leerColores = () => {
      const cs = getComputedStyle(canvas);
      const v = (t: string) => cs.getPropertyValue(t).trim();
      colores = {
        linea: v("--color-line-strong"),
        tinta: v("--color-ink"),
        tintaSuave: v("--color-ink-soft"),
        superficie: v("--color-surface"),
        acento: v("--color-accent"),
        "--color-organic": v("--color-organic"),
        "--color-inorganic": v("--color-inorganic"),
        "--color-empty": v("--color-empty"),
      };
      fuente = cs.fontFamily || "sans-serif";
    };

    const acomodar = () => {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      ancho = r.width;
      alto = r.height;
      canvas.width = Math.max(1, Math.round(ancho * dpr));
      canvas.height = Math.max(1, Math.round(alto * dpr));
      const margenIzq = 18;
      const margenDer = Math.min(200, Math.max(120, ancho * 0.3));
      const arriba = 14;
      const abajo = 26;
      const usable = Math.max(10, ancho - margenIzq - margenDer);
      nodos = CAPAS.map((n, k) => {
        const x = margenIzq + (usable * k) / (CAPAS.length - 1);
        const altoCapa = alto - arriba - abajo;
        const paso = n > 1 ? Math.min(altoCapa / (n - 1), k === CAPAS.length - 1 ? altoCapa / 2.6 : 999) : 0;
        const y0 = arriba + (altoCapa - paso * (n - 1)) / 2;
        return Array.from({ length: n }, (_, i) => ({
          x,
          y: y0 + paso * i,
          act: nodos[k]?.[i]?.act ?? 0.2,
          meta: nodos[k]?.[i]?.meta ?? 0.2,
        }));
      });
    };

    /** Metas de activación de las capas ocultas, estables mientras la lectura no cambie. */
    const fijarMetas = (p: Probabilidades | null) => {
      const vacio = p ? p[2] : 1;
      const actividad = 0.15 + 0.85 * (1 - vacio);
      const semilla = p ? `${Math.round(p[0] * 12)}-${Math.round(p[1] * 12)}` : "x";
      if (semilla === semillaPrevia && p) {
        nodos[CAPAS.length - 1].forEach((n, i) => (n.meta = p[i]));
        return;
      }
      semillaPrevia = semilla;
      const s1 = p ? Math.round(p[0] * 12) : 0;
      const s2 = p ? Math.round(p[1] * 12) : 0;
      nodos.forEach((capa, k) => {
        capa.forEach((n, i) => {
          if (k === 0) n.meta = 0.35 + 0.65 * actividad * ruido(i + 3, s1 + s2);
          else if (k === CAPAS.length - 1) n.meta = p ? p[i] : 0;
          else n.meta = actividad * Math.pow(ruido(k * 31 + i, s1 * 7 + s2 * 13 + k), 1.6);
        });
      });
    };

    const lanzar = (capa: number, desde: number) => {
      if (pulsos.length >= MAX_PULSOS || capa >= CAPAS.length - 1) return;
      const siguiente = nodos[capa + 1];
      const hasta = elegirPonderado(siguiente.map((n) => 0.05 + n.meta * n.meta));
      pulsos.push({ capa, desde, hasta, t: 0, vel: (0.85 + Math.random() * 0.4) / DURACION_SALTO_S });
    };

    const dibujar = (dt: number) => {
      const p = probsRef.current;
      const resaltado = resaltadoRef.current;
      fijarMetas(p);
      const vacio = p ? p[2] : 1;
      const actividad = p ? 0.2 + 0.8 * (1 - vacio) : 0.08;

      // activaciones: se acercan suave a su meta, con un brillo leve
      const tiempo = performance.now() / 1000;
      nodos.forEach((capa, k) =>
        capa.forEach((n, i) => {
          const brillo = k > 0 && k < CAPAS.length - 1 ? 0.06 * Math.sin(tiempo * 2.2 + i * 1.7 + k) : 0;
          n.act += (Math.max(0, Math.min(1, n.meta + brillo)) - n.act) * Math.min(1, dt * 6);
        }),
      );

      // pulsos nuevos desde la entrada
      if (!quieto) {
        const porSegundo = 30 * actividad;
        let nuevos = porSegundo * dt;
        while (nuevos > 0) {
          if (Math.random() < nuevos) lanzar(0, Math.floor(Math.random() * CAPAS[0]));
          nuevos -= 1;
        }
        const vivos: Pulso[] = [];
        for (const q of pulsos) {
          q.t += q.vel * dt;
          if (q.t < 1) vivos.push(q);
          else {
            const llegada = nodos[q.capa + 1][q.hasta];
            if (Math.random() < 0.35 + 0.65 * llegada.meta) {
              if (q.capa + 1 < CAPAS.length - 1) lanzar(q.capa + 1, q.hasta);
            }
          }
        }
        pulsos = vivos;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, ancho, alto);

      // conexiones
      ctx.lineWidth = 1;
      for (let k = 0; k < CAPAS.length - 1; k++) {
        const ultima = k === CAPAS.length - 2;
        for (const a of nodos[k]) {
          for (let j = 0; j < nodos[k + 1].length; j++) {
            const b = nodos[k + 1][j];
            const fuerza = a.act * b.act;
            ctx.globalAlpha = 0.07 + 0.38 * fuerza;
            ctx.strokeStyle = ultima ? colores[SALIDAS[j].token] || colores.linea : fuerza > 0.18 ? colores.acento : colores.linea;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // pulsos
      for (const q of pulsos) {
        const a = nodos[q.capa][q.desde];
        const b = nodos[q.capa + 1][q.hasta];
        const x = a.x + (b.x - a.x) * q.t;
        const y = a.y + (b.y - a.y) * q.t;
        const t2 = Math.max(0, q.t - 0.14);
        const xc = a.x + (b.x - a.x) * t2;
        const yc = a.y + (b.y - a.y) * t2;
        const color = q.capa === CAPAS.length - 2 ? colores[SALIDAS[q.hasta].token] : colores.acento;
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(xc, yc);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // nodos
      const ultimaCapa = CAPAS.length - 1;
      nodos.forEach((capa, k) => {
        capa.forEach((n, i) => {
          const salida = k === ultimaCapa;
          const r = salida ? 6 + 9 * n.act : 4.2;
          ctx.globalAlpha = 1;
          ctx.fillStyle = colores.superficie;
          ctx.strokeStyle = colores.linea;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.globalAlpha = salida ? 0.25 + 0.75 * n.act : Math.min(1, n.act * 1.15);
          ctx.fillStyle = salida ? colores[SALIDAS[i].token] : colores.acento;
          ctx.beginPath();
          ctx.arc(n.x, n.y, salida ? r : r - 0.6, 0, Math.PI * 2);
          ctx.fill();
          if (salida && resaltado === SALIDAS[i].clase) {
            const onda = quieto ? 0.5 : (tiempo * 1.2) % 1;
            ctx.globalAlpha = 0.6 * (1 - onda);
            ctx.strokeStyle = colores[SALIDAS[i].token];
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(n.x, n.y, r + 4 + onda * 14, 0, Math.PI * 2);
            ctx.stroke();
          }
        });
      });

      // rótulos de salida
      ctx.globalAlpha = 1;
      ctx.textBaseline = "middle";
      const tam = Math.max(11, Math.min(15, ancho / 34));
      const salidas = nodos[ultimaCapa];
      // Con poco alto, nombre y porcentaje van en la misma línea.
      const enUnaLinea = salidas.length > 1 && salidas[1].y - salidas[0].y < tam * 2.7;
      salidas.forEach((n, i) => {
        const xTexto = n.x + 24;
        const gana = p ? p.indexOf(Math.max(...p)) === i : false;
        const pct = p ? `${Math.round(p[i] * 100)} %` : "--";
        ctx.fillStyle = gana ? colores.tinta : colores.tintaSuave;
        ctx.font = `${gana ? 600 : 500} ${tam}px ${fuente}`;
        if (enUnaLinea) {
          ctx.fillText(SALIDAS[i].nombre, xTexto, n.y);
          const w = ctx.measureText(SALIDAS[i].nombre).width;
          ctx.font = `600 ${tam}px ${fuente}`;
          ctx.fillStyle = colores.tinta;
          ctx.fillText(pct, xTexto + w + 6, n.y);
        } else {
          ctx.fillText(SALIDAS[i].nombre, xTexto, n.y - tam * 0.55);
          ctx.font = `600 ${tam * 1.05}px ${fuente}`;
          ctx.fillStyle = colores.tinta;
          ctx.fillText(pct, xTexto, n.y + tam * 0.65);
        }
      });

      // rótulos de capa (sin salirse del lienzo)
      ctx.fillStyle = colores.tintaSuave;
      ctx.font = `500 ${Math.max(10, tam - 2)}px ${fuente}`;
      ctx.textAlign = "center";
      ROTULOS_CAPA.forEach((t, k) => {
        if (!t) return;
        const x = t === "Convoluciones" ? (nodos[1][0].x + nodos[2][0].x) / 2 : nodos[k][0].x;
        const medio = ctx.measureText(t).width / 2;
        ctx.fillText(t, Math.max(medio + 1, Math.min(ancho - medio - 1, x)), alto - 10);
      });
      ctx.textAlign = "start";
    };

    leerColores();
    acomodar();
    const ro = new ResizeObserver(() => {
      acomodar();
      if (quieto) dibujar(0.016);
    });
    ro.observe(canvas);
    // El tema puede cambiar (claro/oscuro): relee los colores cuando cambia la clase de un ancestro.
    const mo = new MutationObserver(leerColores);
    let el: HTMLElement | null = canvas.parentElement;
    while (el) {
      mo.observe(el, { attributes: true, attributeFilter: ["class"] });
      el = el.parentElement;
    }

    let raf = 0;
    let previo = performance.now();
    let temporizador: ReturnType<typeof setInterval> | undefined;
    const cuadro = (ahora: number) => {
      const dt = Math.min(0.05, (ahora - previo) / 1000);
      previo = ahora;
      if (!document.hidden) dibujar(dt);
      raf = requestAnimationFrame(cuadro);
    };
    if (quieto) {
      // Sin animación: se redibuja con cada lectura nueva (5 por segundo).
      temporizador = setInterval(() => dibujar(1), 200);
    } else {
      raf = requestAnimationFrame(cuadro);
    }

    return () => {
      cancelAnimationFrame(raf);
      clearInterval(temporizador);
      ro.disconnect();
      mo.disconnect();
    };
  }, [probsRef, resaltadoRef]);

  return <canvas ref={canvasRef} className={cx("block h-full w-full", className)} aria-hidden="true" />;
}
