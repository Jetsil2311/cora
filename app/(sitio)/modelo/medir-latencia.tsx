"use client";

import { useState } from "react";
import { Boton, Dato } from "@/components/ui";
import { cargarModelo, medirLatencia } from "@/lib/modelo";

type Estado =
  | { tipo: "inicial" }
  | { tipo: "midiendo"; etapa: string; avance: number }
  | { tipo: "listo"; mediana: number; p95: number; n: number; backend: string }
  | { tipo: "error"; mensaje: string };

const INFERENCIAS = 40;

/** Carga TF.js y el modelo solo al pedirlo, y mide el tiempo por foto en el equipo de quien visita. */
export function MedirLatencia() {
  const [estado, setEstado] = useState<Estado>({ tipo: "inicial" });

  const medir = async () => {
    setEstado({ tipo: "midiendo", etapa: "Cargando la red", avance: 0 });
    try {
      const c = await cargarModelo((f, etapa) => setEstado({ tipo: "midiendo", etapa, avance: f * 0.8 }));
      setEstado({ tipo: "midiendo", etapa: `Midiendo ${INFERENCIAS} fotos`, avance: 0.9 });
      const r = await medirLatencia(c, INFERENCIAS);
      setEstado({ tipo: "listo", ...r });
    } catch (e) {
      setEstado({ tipo: "error", mensaje: (e as Error).message });
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-medium text-ink">En este equipo</h3>
        <Boton tamano="sm" onClick={medir} disabled={estado.tipo === "midiendo"}>
          {estado.tipo === "listo" ? "Medir otra vez" : "Medir aquí"}
        </Boton>
      </div>
      <div className="mt-3 min-h-16 rounded-xl bg-sunken px-4 py-3 text-sm" aria-live="polite">
        {estado.tipo === "inicial" && (
          <p className="text-ink-soft">Corre {INFERENCIAS} fotos de prueba en la GPU de tu navegador. No se sube ninguna imagen.</p>
        )}
        {estado.tipo === "midiendo" && (
          <div>
            <p className="text-ink">{estado.etapa}…</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${estado.avance * 100}%` }} />
            </div>
          </div>
        )}
        {estado.tipo === "listo" && (
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Dato titulo="Mediana">{estado.mediana.toFixed(1)} ms</Dato>
            <Dato titulo="El 95 % tarda menos de">{estado.p95.toFixed(1)} ms</Dato>
            <Dato titulo="Fotos">{estado.n}</Dato>
            <Dato titulo="Cálculo">{estado.backend}</Dato>
          </dl>
        )}
        {estado.tipo === "error" && <p className="text-ink">No se pudo medir: {estado.mensaje}</p>}
      </div>
    </div>
  );
}
