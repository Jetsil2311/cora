"use client";

import { useEffect, useRef } from "react";
import type { Clase, Probabilidades } from "@/lib/clases";
import { probabilidadesSinteticas } from "@/lib/sintetico";
import { RedNeuronalEnVivo } from "./presentacion/red-neuronal";

/**
 * La red de /presentacion para la portada, alimentada con lecturas simuladas:
 * pasa por placa vacía, orgánico, vacía e inorgánico, y marca la decisión
 * cuando la lectura lleva un momento estable.
 */

const GUION: { clase: Clase; ms: number }[] = [
  { clase: "vacio", ms: 1800 },
  { clase: "organico", ms: 3400 },
  { clase: "vacio", ms: 1800 },
  { clase: "inorganico", ms: 3400 },
];
const DECIDE_TRAS_MS = 1200;

export function RedAnimada({ className }: { className?: string }) {
  const probsRef = useRef<Probabilidades | null>(null);
  const resaltadoRef = useRef<Clase | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      probsRef.current = probabilidadesSinteticas("organico");
      resaltadoRef.current = "organico";
      return;
    }
    let paso = 0;
    let inicio = performance.now();
    const id = window.setInterval(() => {
      const ahora = performance.now();
      if (ahora - inicio > GUION[paso].ms) {
        paso = (paso + 1) % GUION.length;
        inicio = ahora;
      }
      const { clase } = GUION[paso];
      probsRef.current = probabilidadesSinteticas(clase);
      resaltadoRef.current = clase !== "vacio" && ahora - inicio > DECIDE_TRAS_MS ? clase : null;
    }, 200);
    return () => window.clearInterval(id);
  }, []);

  return <RedNeuronalEnVivo probsRef={probsRef} resaltadoRef={resaltadoRef} className={className} />;
}
