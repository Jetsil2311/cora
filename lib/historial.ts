/**
 * historial.ts · registro de la demostración, CSV y umbral sugerido.
 *
 * Cada fila guarda hora, clase, confianza y decisión. Si quien opera marca qué
 * era el objeto en realidad, el sitio sugiere el menor umbral que mantiene la
 * contaminación del orgánico (inorgánico que terminaría en orgánico) en 5 % o menos.
 */
import type { Fila } from "./decision";
import { NOMBRE } from "./clases";

export type Real = "organico" | "inorganico";
export interface FilaHistorial extends Fila {
  real?: Real;
}

/** Máximo de filas que se guardan en el navegador. */
export const MAXIMO_FILAS = 1000;

export function horaCorta(ms: number): string {
  return new Date(ms).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
}

export function contar(filas: FilaHistorial[]) {
  const c = { total: 0, organico: 0, inorganico: 0, dudas: 0, atorados: 0 };
  for (const f of filas) {
    if (f.resultado === "cancelado") continue;
    c.total++;
    c[f.decision]++;
    if (f.duda) c.dudas++;
    if (f.resultado === "atorado") c.atorados++;
  }
  return c;
}

/** Menor umbral (0.50…0.99) con contaminación del orgánico ≤ máximo, según las filas marcadas. */
export function umbralSugerido(filas: FilaHistorial[], maximo = 0.05) {
  const inorg = filas.filter((f) => f.real === "inorganico" && f.resultado !== "cancelado");
  const marcadas = filas.filter((f) => f.real && f.resultado !== "cancelado").length;
  if (inorg.length < 5) return { umbral: null as number | null, inorganicas: inorg.length, marcadas };
  for (let u = 0.5; u <= 0.991; u += 0.01) {
    const contaminadas = inorg.filter((f) => f.probOrganico >= u).length;
    if (contaminadas / inorg.length <= maximo) {
      return { umbral: Math.round(u * 100) / 100, inorganicas: inorg.length, marcadas };
    }
  }
  return { umbral: 0.99, inorganicas: inorg.length, marcadas };
}

export function aCSV(filas: FilaHistorial[]): string {
  const enc = [
    "id",
    "fecha_hora",
    "clase_red",
    "confianza",
    "prob_organico",
    "umbral",
    "decision",
    "duda",
    "forzado",
    "reintentos",
    "resultado",
    "sin_fin",
    "real",
  ];
  const lineas = filas.map((f) =>
    [
      f.id,
      new Date(f.hora).toISOString(),
      NOMBRE[f.clase],
      f.confianza.toFixed(4),
      f.probOrganico.toFixed(4),
      f.umbral.toFixed(2),
      NOMBRE[f.decision],
      f.duda ? "si" : "no",
      f.forzado ? "si" : "no",
      f.reintentos,
      f.resultado,
      f.sinFin ? "si" : "no",
      f.real ? NOMBRE[f.real] : "",
    ].join(","),
  );
  return "﻿" + [enc.join(","), ...lineas].join("\n");
}

export function descargarArchivo(nombre: string, contenido: BlobPart, tipo: string): void {
  const blob = new Blob([contenido], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function sello(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}
