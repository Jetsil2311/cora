/**
 * sintetico.ts · entrada simulada para probar la demostración sin modelo ni cámara.
 *
 * No es la red: genera probabilidades con ruido para una escena elegida a mano
 * (orgánico, inorgánico, dudoso o vacío). Sirve para ensayar la máquina de
 * estados, el servo y el registro antes de tener el modelo entrenado.
 */
import type { Probabilidades } from "./clases";

export type Escena = "vacio" | "organico" | "inorganico" | "dudoso";

export const ESCENAS: { id: Escena; nombre: string }[] = [
  { id: "organico", nombre: "Orgánico" },
  { id: "inorganico", nombre: "Inorgánico" },
  { id: "dudoso", nombre: "Dudoso" },
  { id: "vacio", nombre: "Vaciar" },
];

function ruido(amplitud: number) {
  return (Math.random() * 2 - 1) * amplitud;
}

function normalizar(xs: number[]): Probabilidades {
  const v = xs.map((x) => Math.max(0.001, x));
  const s = v.reduce((a, b) => a + b, 0);
  return [v[0] / s, v[1] / s, v[2] / s];
}

export function probabilidadesSinteticas(escena: Escena): Probabilidades {
  switch (escena) {
    case "organico":
      return normalizar([0.9 + ruido(0.06), 0.07 + ruido(0.04), 0.03 + ruido(0.02)]);
    case "inorganico":
      return normalizar([0.06 + ruido(0.04), 0.91 + ruido(0.06), 0.03 + ruido(0.02)]);
    case "dudoso":
      return normalizar([0.55 + ruido(0.12), 0.4 + ruido(0.12), 0.05 + ruido(0.03)]);
    case "vacio":
    default:
      return normalizar([0.03 + ruido(0.02), 0.03 + ruido(0.02), 0.94 + ruido(0.04)]);
  }
}
