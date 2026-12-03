"use client";

import { useState } from "react";
import { Boton } from "@/components/ui";
import { cargarModelo, medirLatencia } from "@/lib/modelo";

type Estado =
  | { tipo: "inicial" }
  | { tipo: "midiendo"; etapa: string }
  | { tipo: "listo"; mediana: number; p95: number; n: number; backend: string }
  | { tipo: "error"; mensaje: string };

/** Carga TF.js y el modelo solo al pedirlo, y mide la latencia en el equipo de quien visita. */
export function MedirLatencia() {
  const [estado, setEstado] = useState<Estado>({ tipo: "inicial" });

  const medir = async () => {
    setEstado({ tipo: "midiendo", etapa: "Cargando la red" });
    try {
      const c = await cargarModelo((f, etapa) => setEstado({ tipo: "midiendo", etapa: `${etapa} · ${Math.round(f * 100)} %` }));
      setEstado({ tipo: "midiendo", etapa: "Midiendo 40 inferencias" });
      const r = await medirLatencia(c, 40);
      setEstado({ tipo: "listo", ...r });
    } catch (e) {
      setEstado({ tipo: "error", mensaje: (e as Error).message });
    }
  };

  return (
    <div className="space-y-3">
      <Boton onClick={medir} disabled={estado.tipo === "midiendo"}>
        {estado.tipo === "listo" ? "Medir otra vez" : "Medir en este equipo"}
      </Boton>
      <div className="min-h-16 rounded-2xl bg-surface px-4 py-3 text-sm shadow-well" aria-live="polite">
        {estado.tipo === "inicial" && (
          <p className="text-ink-soft">Corre 40 inferencias aquí mismo, en la GPU de tu navegador. No se sube ninguna imagen.</p>
        )}
        {estado.tipo === "midiendo" && <p className="text-ink">{estado.etapa}…</p>}
        {estado.tipo === "listo" && (
          <p className="text-ink">
            Mediana <strong className="text-2xl tabular-nums">{estado.mediana.toFixed(1)} ms</strong> · p95{" "}
            <span className="tabular-nums">{estado.p95.toFixed(1)} ms</span> · {estado.n} fotos · backend {estado.backend}
          </p>
        )}
        {estado.tipo === "error" && <p className="text-ink">{estado.mensaje}</p>}
      </div>
    </div>
  );
}
