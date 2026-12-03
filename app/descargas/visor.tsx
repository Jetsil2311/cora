"use client";

import { useState } from "react";
import { Segmentado } from "@/components/controles";
import { Copiar } from "@/components/copiar";

/** Visor del sketch: pestañas en una pista cóncava y el código en un pozo con texto mono. */
export function VisorCodigo({ archivos }: { archivos: { nombre: string; texto: string }[] }) {
  const [actual, setActual] = useState(archivos[0]?.nombre ?? "");
  const archivo = archivos.find((a) => a.nombre === actual) ?? archivos[0];
  if (!archivo) return null;
  const lineas = archivo.texto.replace(/\n$/, "").split("\n");
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmentado
          etiqueta="Archivo a mostrar"
          tamano="sm"
          valor={actual}
          alCambiar={setActual}
          opciones={archivos.map((a) => ({ id: a.nombre, nombre: <span className="font-mono">{a.nombre}</span> }))}
          className="max-w-full overflow-x-auto"
        />
        <Copiar texto={archivo.texto} etiqueta="Copiar código" />
      </div>
      <div className="neu-scroll mt-4 max-h-[34rem] overflow-auto rounded-[1.75rem] bg-surface p-4 shadow-well sm:p-5">
        <pre className="font-mono text-[0.8rem] leading-relaxed text-ink" tabIndex={0} aria-label={`Contenido de ${archivo.nombre}`}>
          <code>
            {lineas.map((l, i) => (
              <span key={i} className="grid grid-cols-[3ch_1fr] gap-4">
                <span className="text-right text-ink-soft select-none">{i + 1}</span>
                <span className="whitespace-pre">{l || " "}</span>
              </span>
            ))}
          </code>
        </pre>
      </div>
    </div>
  );
}
