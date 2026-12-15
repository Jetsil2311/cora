/**
 * vacio.ts · la clase «vacío» sin reentrenar la red.
 *
 * La red publicada sabe distinguir orgánico de inorgánico, pero nunca vio una
 * placa vacía (su tercera salida no aprendió nada). En vez de reentrenar, se
 * compara cada cuadro con fotos de la placa vacía (public/vacio_refs/) por zonas:
 *
 *   1. Se toma una capa intermedia de MobileNetV2 (CAPA_PARCHES): un mapa de
 *      6×6 zonas, cada una descrita por 192 números (su «huella», normalizada L2).
 *      Las huellas de todas las zonas de todas las fotos de referencia forman el banco.
 *   2. En cada cuadro, cada zona busca su zona más parecida del banco (similitud
 *      coseno). Eso da un mapa de 6×6 parecidos.
 *   3. La similitud del cuadro es el PEOR parecido del mapa: basta una zona que no
 *      se parezca a ninguna placa vacía (donde está el objeto) para bajarla.
 *      Si llega al umbral → «vacío». Si no, decide la red (orgánico / inorgánico)
 *      sin tocar sus probabilidades.
 *
 * Por qué por zonas y no con el promedio global (la capa antes del clasificador):
 * medido con 153 fotos reales de la placa vacía y 600 objetos de TrashNet pegados
 * sobre esas fotos, el promedio global reconocía solo el 50 % de las placas vacías
 * con 1 % de objetos confundidos; por zonas, el 92 %. Las sombras cambian el
 * promedio global casi tanto como un objeto; por zonas, una sombra sigue
 * pareciéndose a zonas con sombra del banco.
 *
 * Este archivo es código puro (sin TF.js ni DOM) para poder probarlo con `npm test`.
 */
import type { Probabilidades } from "./clases";

/**
 * ★ EL UMBRAL. Similitud mínima (0…1) que debe tener la zona menos parecida del
 * cuadro con alguna zona de las referencias para decir «vacío».
 * Súbelo si objetos reales salen como «vacío»; bájalo si la placa vacía no se reconoce.
 * Calíbralo en /calibrar?debug=1 con fotos de la placa vacía y con objetos.
 *
 * Medido (validación cruzada por bloques de tiempo, placas sin manos):
 *   0.82 → 96 % de vacías reconocidas, 6.2 % de objetos tomados por vacío
 *   0.84 → 94 %, 3.2 %
 *   0.85 → 93 %, 2 %     (elegido entonces)
 *   0.86 → 92 %, 1.0 %
 *   0.88 → 86 %, 0.2 %
 * Los objetos eran de TrashNet pegados sobre las fotos (sin sombra real): con
 * objetos reales, mide de nuevo en /calibrar.
 * Cámara actual (15 dic 2026, 117 fotos). Con 80 de banco y 37 de prueba separadas
 * por bloques de tiempo, y 120 objetos de TrashNet pegados encima:
 *   vacías: la más baja 0.875, la mediana 0.98
 *   objetos: 119 de 120 por debajo de 0.83; uno llegó a 0.897
 *   0.86 → 37/37 vacías reconocidas, 1/120 objetos tomados por vacío
 *   0.82 → en la práctica la placa real salía por debajo de 0.86; 2/120 objetos
 * Después la cámara se movió otra vez: se agregaron 140 fotos (cam4_*) y se dejaron
 * las cam3_*. Con 100 de cam4 + todas las cam3 de banco: 40/40 vacías de prueba
 * (0.99 o más) y 5/120 objetos pegados por encima de 0.82 (igual que en 0.86).  ← 0.82
 */
export const UMBRAL_SIMILITUD_VACIO = 0.82;

/**
 * Capa de MobileNetV2 de la que salen las huellas por zona (6×6×192 con entrada
 * de 96). Se busca por nombre en el modelo.
 */
export const CAPA_PARCHES = "block_13_expand_relu";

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
  /** Similitud de la zona menos parecida (−1…1), o null si no hay referencias cargadas. */
  similitud: number | null;
  /** Parecido de cada zona (fila por fila, lado×lado), o null. Para ver dónde está lo «raro». */
  mapa: number[] | null;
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

/**
 * Mapa de parecidos por zona: para cada zona del cuadro, la mayor similitud coseno
 * con cualquier zona del banco. Versión de referencia en JS puro (la demo hace lo
 * mismo en la GPU con tf.matMul). `zonas` y `banco` vienen aplanados, C números por zona.
 */
export function mapaDeParecidos(zonas: ArrayLike<number>, banco: ArrayLike<number>, C: number): number[] {
  const nz = Math.floor(zonas.length / C);
  const nb = Math.floor(banco.length / C);
  const mapa: number[] = [];
  for (let i = 0; i < nz; i++) {
    let mejor = -Infinity;
    for (let j = 0; j < nb; j++) {
      let s = 0;
      for (let k = 0; k < C; k++) s += zonas[i * C + k] * banco[j * C + k];
      if (s > mejor) mejor = s;
    }
    mapa.push(mejor);
  }
  return mapa;
}

/** Similitud del cuadro: la de su zona menos parecida. null sin mapa. */
export function similitudDeMapa(mapa: readonly number[] | null): number | null {
  return mapa && mapa.length ? Math.min(...mapa) : null;
}

/**
 * Combina el mapa de parecidos con la predicción de la red.
 *  · Vacío: las probabilidades pasan a [0, 0, 1] y la puntuación es la similitud.
 *  · No vacío: las probabilidades de la red se devuelven tal cual (comportamiento de siempre).
 */
export function combinar(
  probsRed: Probabilidades,
  mapa: readonly number[] | null,
  umbral = UMBRAL_SIMILITUD_VACIO,
): { clase: ClaseFinal; puntuacion: number; probs: Probabilidades; vacio: InfoVacio } {
  const similitud = similitudDeMapa(mapa);
  const esVacio = similitud != null && similitud >= umbral;
  const vacio: InfoVacio = { similitud, mapa: mapa ? [...mapa] : null, umbral, esVacio };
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
