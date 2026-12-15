/**
 * vacio.ts · la clase «vacío» sin reentrenar la red.
 *
 * La red publicada sabe distinguir orgánico de inorgánico, pero nunca vio una
 * placa vacía (su tercera salida no aprendió nada). En vez de reentrenar:
 *
 *   1. Se toma la capa anterior al clasificador de MobileNetV2 (el promedio
 *      global, 1280 números por imagen) como «huella» de la imagen: el embedding.
 *   2. Se calculan las huellas de fotos de referencia de la placa vacía
 *      (public/vacio_refs/), normalizadas a largo 1 (L2).
 *   3. Para cada cuadro se mide la similitud coseno con todas las referencias y
 *      se queda la mayor. Si llega al umbral → «vacío». Si no, se usa la
 *      predicción normal de la red (orgánico / inorgánico) sin tocarla.
 *
 * Este archivo es código puro (sin TF.js ni DOM) para poder probarlo con `npm test`.
 */
import type { Probabilidades } from "./clases";

/**
 * ★ EL UMBRAL. Similitud coseno mínima (0…1) con alguna referencia para decir «vacío».
 * Súbelo si objetos reales salen como «vacío»; bájalo si la placa vacía no se reconoce.
 * Calíbralo en /calibrar?debug=1 con fotos de la placa vacía y con objetos.
 */
export const UMBRAL_SIMILITUD_VACIO = 0.85;

/** Carpeta pública con las fotos de la placa vacía (se suelta ahí cualquier .jpg/.png/.webp). */
export const CARPETA_REFERENCIAS = "/vacio_refs/";
/** Lista de esa carpeta, generada por app/vacio_refs.json/route.ts. */
export const RUTA_LISTA_REFERENCIAS = "/vacio_refs.json";

/**
 * Con menos fotos que esto, cada foto se multiplica con aumentos ligeros (volteos,
 * giros, brillo, contraste, recortes). Con suficientes fotos reales ya no hace falta.
 */
export const AUMENTAR_SI_HAY_MENOS_DE = 8;

/** Lo que devuelve la clasificación de 3 clases. */
export type ClaseFinal = "vacio" | "organico" | "inorganico";

export interface InfoVacio {
  /** Mayor similitud coseno con las referencias (−1…1), o null si no hay referencias cargadas. */
  similitud: number | null;
  /** Umbral con el que se decidió. */
  umbral: number;
  /** true si la similitud llegó al umbral. */
  esVacio: boolean;
}

/** Normaliza un vector a largo 1 (L2). Devuelve una copia. */
export function normalizarL2(v: ArrayLike<number>): Float32Array {
  let suma = 0;
  for (let i = 0; i < v.length; i++) suma += v[i] * v[i];
  const n = Math.sqrt(suma) || 1;
  const out = new Float32Array(v.length);
  for (let i = 0; i < v.length; i++) out[i] = v[i] / n;
  return out;
}

/** Producto punto. Con vectores ya normalizados es la similitud coseno. */
export function punto(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let s = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) s += a[i] * b[i];
  return s;
}

/** Mayor similitud coseno entre `huella` (normalizada) y las referencias (normalizadas). null si no hay referencias. */
export function similitudMaxima(huella: ArrayLike<number>, referencias: readonly ArrayLike<number>[]): number | null {
  if (!referencias.length) return null;
  let mejor = -Infinity;
  for (const r of referencias) mejor = Math.max(mejor, punto(huella, r));
  return mejor;
}

/**
 * Combina la similitud con la predicción de la red.
 *  · Vacío: las probabilidades pasan a [0, 0, 1] y la puntuación es la similitud.
 *  · No vacío: las probabilidades de la red se devuelven tal cual (comportamiento de siempre).
 */
export function combinar(
  probsRed: Probabilidades,
  similitud: number | null,
  umbral = UMBRAL_SIMILITUD_VACIO,
): { clase: ClaseFinal; puntuacion: number; probs: Probabilidades; vacio: InfoVacio } {
  const esVacio = similitud != null && similitud >= umbral;
  const vacio: InfoVacio = { similitud, umbral, esVacio };
  if (esVacio) return { clase: "vacio", puntuacion: similitud, probs: [0, 0, 1], vacio };

  // Sin coincidencia: la red decide entre sus salidas, igual que antes.
  const i = probsRed[0] >= probsRed[1] && probsRed[0] >= probsRed[2] ? 0 : probsRed[1] >= probsRed[2] ? 1 : 2;
  const clase: ClaseFinal = i === 0 ? "organico" : i === 1 ? "inorganico" : "vacio";
  return { clase, puntuacion: probsRed[i], probs: probsRed, vacio };
}

/**
 * Sugiere un umbral a partir de fotos etiquetadas a mano: el punto medio entre la
 * menor similitud de las fotos vacías y la mayor de las fotos con objeto.
 * `separadas` es false si se enciman (no hay umbral que acierte en todas).
 */
export function sugerirUmbral(
  vacias: readonly number[],
  conObjeto: readonly number[],
): { umbral: number; separadas: boolean; margen: number } | null {
  if (!vacias.length || !conObjeto.length) return null;
  const minVacia = Math.min(...vacias);
  const maxObjeto = Math.max(...conObjeto);
  return {
    umbral: Math.round(((minVacia + maxObjeto) / 2) * 1000) / 1000,
    separadas: minVacia > maxObjeto,
    margen: minVacia - maxObjeto,
  };
}
