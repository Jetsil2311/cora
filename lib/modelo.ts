/**
 * modelo.ts · carga TF.js y hace la inferencia.
 *
 * TF.js y el modelo se importan solo cuando se llama a cargarModelo(): la
 * portada no paga ese peso. La inferencia corre en la GPU del navegador
 * (WebGL, o CPU si no hay WebGL) y las fotos nunca salen de la computadora.
 *
 * Formatos que acepta, en /model/:
 *  · graph-model (salida de exportar.ipynb, float16). La capa Rescaling va
 *    dentro del modelo: se le mandan píxeles crudos 0–255, sin normalizar.
 *  · layers-model (plan B: Teachable Machine; normalización −1…1 fuera del modelo)
 *
 * API mínima:
 *  · CLASES: orden de las salidas del modelo.
 *  · cargarModelo(alProgreso?): carga una sola vez y calienta la GPU.
 *  · predecir(fuente): probabilidades crudas del modelo y el tiempo real de la inferencia.
 * Aquí no hay umbrales ni decisiones: eso vive en decision.ts.
 */
import type { GraphModel } from "@tensorflow/tfjs-converter";
import type { Tensor } from "@tensorflow/tfjs-core";
import type { LayersModel } from "@tensorflow/tfjs-layers";
import { CLASES, claseDesdeEtiqueta, type Probabilidades } from "./clases";
import { RUTA_MODELO, RUTA_TARJETA_MODELO, TAMANO_ENTRADA } from "./sitio";

/** Orden de las 3 salidas softmax: [organico, inorganico, vacio]. */
export { CLASES };

type TF = typeof import("@tensorflow/tfjs-core");

export type CodigoError = "no-encontrado" | "formato" | "red" | "etiquetas" | "sin-cargar";

export class ErrorModelo extends Error {
  constructor(
    public codigo: CodigoError,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorModelo";
  }
}

/** Lo que acepta predecir(): un cuadro ya dibujado, el video en vivo o píxeles sueltos. */
export type FuentePixeles = HTMLCanvasElement | HTMLVideoElement | ImageData;

export interface Prediccion {
  /** Salidas del modelo tal cual, en el orden de CLASES. */
  probs: number[];
  /** Tiempo de la inferencia completa (píxeles → GPU → probabilidades leídas), en ms. */
  ms: number;
}

export interface Clasificador {
  /** Lado de la imagen de entrada que espera la red (96 en el plan). */
  tamEntrada: number;
  backend: string;
  formato: "graph-model" | "layers-model";
  version: string | null;
  etiquetas: string[];
  clasificar(fuente: HTMLCanvasElement): Promise<{ probs: Probabilidades; ms: number }>;
}

export interface TarjetaSitio {
  version?: string;
  clases?: string[];
  normalizacion_incluida?: boolean;
}

/** Todo lo que necesita una inferencia, listo después de cargar. */
interface RedCargada {
  tf: TF;
  modelo: GraphModel | LayersModel;
  tamEntrada: number;
  normalizacionIncluida: boolean;
}

let tfPromesa: Promise<TF> | null = null;
let clasificadorPromesa: Promise<Clasificador> | null = null;
let red: RedCargada | null = null;

async function cargarTF(): Promise<TF> {
  if (!tfPromesa) {
    tfPromesa = (async () => {
      const tf = await import("@tensorflow/tfjs-core");
      await Promise.all([import("@tensorflow/tfjs-backend-webgl"), import("@tensorflow/tfjs-backend-cpu")]);
      let ok = false;
      try {
        ok = await tf.setBackend("webgl");
      } catch {
        ok = false;
      }
      if (!ok) await tf.setBackend("cpu");
      await tf.ready();
      return tf;
    })();
    tfPromesa.catch(() => {
      tfPromesa = null;
    });
  }
  return tfPromesa;
}

async function leerJSON<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url, { cache: "no-cache" });
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}

function softmax(xs: number[]): number[] {
  const m = Math.max(...xs);
  const e = xs.map((x) => Math.exp(x - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / s);
}

/**
 * Una inferencia: fromPixels → 96×96 (solo si hace falta) → float32 → lote de 1
 * → predict → probabilidades. Todo lo intermedio se libera en tf.tidy; el único
 * tensor que sale de ahí se libera después de leerlo.
 */
async function inferir(r: RedCargada, fuente: FuentePixeles): Promise<Prediccion> {
  const { tf, modelo, tamEntrada, normalizacionIncluida } = r;
  const t0 = performance.now();
  const salida = tf.tidy((): Tensor => {
    const pixeles = tf.browser.fromPixels(fuente); // int32 [alto, ancho, 3], 0–255
    const [alto, ancho] = pixeles.shape;
    const cuadro =
      alto === tamEntrada && ancho === tamEntrada
        ? pixeles
        : // halfPixelCenters = true, como tf.image.resize de TF2 en Colab
          tf.image.resizeBilinear(pixeles, [tamEntrada, tamEntrada], false, true);
    let x = tf.cast(cuadro, "float32");
    // Solo el plan B (Teachable Machine) normaliza aquí; el graph-model ya trae su Rescaling.
    if (!normalizacionIncluida) x = tf.sub(tf.div(x, 127.5), 1);
    const y = modelo.predict(tf.expandDims(x, 0));
    if (Array.isArray(y)) return y[0];
    if (y instanceof tf.Tensor) return y;
    return Object.values(y)[0];
  });
  try {
    // data() espera a que la GPU termine: el tiempo medido es el real.
    const probs = Array.from(await salida.data());
    return { probs, ms: performance.now() - t0 };
  } finally {
    salida.dispose();
  }
}

/**
 * Corre la red sobre un canvas, un video o un ImageData. Devuelve las salidas
 * del modelo sin tocar, en el orden de CLASES, y el tiempo en ms.
 * Requiere que cargarModelo() haya terminado.
 */
export function predecir(fuente: FuentePixeles): Promise<Prediccion> {
  if (!red) {
    return Promise.reject(
      new ErrorModelo("sin-cargar", "La red todavía no está cargada: espera a que termine cargarModelo()."),
    );
  }
  return inferir(red, fuente);
}

/**
 * Carga (una sola vez por pestaña) el modelo publicado en /model/ y lo calienta.
 * alProgreso recibe una fracción 0…1 y una descripción de la etapa.
 */
export function cargarModelo(alProgreso?: (fraccion: number, etapa: string) => void): Promise<Clasificador> {
  if (!clasificadorPromesa) {
    clasificadorPromesa = cargarModeloSinCache(alProgreso);
    clasificadorPromesa.catch(() => {
      clasificadorPromesa = null;
    });
  } else {
    alProgreso?.(1, "Modelo en memoria");
  }
  return clasificadorPromesa;
}

async function cargarModeloSinCache(
  alProgreso?: (fraccion: number, etapa: string) => void,
): Promise<Clasificador> {
  alProgreso?.(0.02, "Buscando el modelo");
  let manifiesto: { format?: string; modelTopology?: unknown } | null = null;
  try {
    const r = await fetch(RUTA_MODELO, { cache: "no-cache" });
    if (r.status === 404) {
      throw new ErrorModelo(
        "no-encontrado",
        "No hay modelo en /model/model.json. Copia ahí la salida de exportar.ipynb (model.json y los archivos .bin).",
      );
    }
    if (!r.ok) throw new ErrorModelo("red", `El servidor respondió ${r.status} al pedir el modelo.`);
    manifiesto = await r.json();
  } catch (e) {
    if (e instanceof ErrorModelo) throw e;
    throw new ErrorModelo("red", "No se pudo leer /model/model.json (¿sin conexión o JSON dañado?).");
  }

  const formato: Clasificador["formato"] =
    manifiesto?.format === "layers-model" ||
    (!manifiesto?.format && typeof manifiesto?.modelTopology === "object" && manifiesto?.modelTopology !== null &&
      "model_config" in (manifiesto.modelTopology as object))
      ? "layers-model"
      : "graph-model";

  alProgreso?.(0.08, "Cargando TensorFlow.js");
  let tf: TF;
  try {
    tf = await cargarTF();
  } catch (e) {
    throw new ErrorModelo("formato", `No se pudo iniciar TensorFlow.js (ni WebGL ni CPU): ${(e as Error).message}`);
  }

  // Tarjeta del modelo (orden de clases y normalización) o, en el plan B, metadata.json de Teachable Machine.
  const tarjeta = await leerJSON<TarjetaSitio>(RUTA_TARJETA_MODELO);
  const metadataTM = tarjeta ? null : await leerJSON<{ labels?: string[] }>("/model/metadata.json");
  const etiquetas = tarjeta?.clases ?? metadataTM?.labels ?? [...CLASES];
  const normalizacionIncluida = tarjeta?.normalizacion_incluida ?? formato === "graph-model";

  // orden[i] = posición canónica de la salida i del modelo
  const orden = etiquetas.map((e) => claseDesdeEtiqueta(e));
  if (orden.length !== 3 || orden.some((o) => o === null) || new Set(orden).size !== 3) {
    throw new ErrorModelo(
      "etiquetas",
      `Las etiquetas del modelo (${etiquetas.join(", ")}) no corresponden a orgánico, inorgánico y vacío.`,
    );
  }
  const posiciones = orden.map((o) => CLASES.indexOf(o!));

  alProgreso?.(0.15, "Descargando pesos");
  const progresoPesos = (f: number) => alProgreso?.(0.15 + f * 0.75, "Descargando pesos");
  let modelo: GraphModel | LayersModel;
  try {
    if (formato === "layers-model") {
      const { loadLayersModel } = await import("@tensorflow/tfjs-layers");
      modelo = await loadLayersModel(RUTA_MODELO, { onProgress: progresoPesos });
    } else {
      const { loadGraphModel } = await import("@tensorflow/tfjs-converter");
      modelo = await loadGraphModel(RUTA_MODELO, { onProgress: progresoPesos });
    }
  } catch (e) {
    throw new ErrorModelo(
      "formato",
      `TF.js no pudo cargar el modelo (revisa que model.json y los group1-shard*.bin sean de la misma exportación): ${(e as Error).message}`,
    );
  }

  const forma = modelo.inputs[0]?.shape ?? [];
  const tamEntrada = typeof forma[1] === "number" && forma[1] > 0 ? forma[1] : TAMANO_ENTRADA;
  const cargada: RedCargada = { tf, modelo, tamEntrada, normalizacionIncluida };

  // Calentamiento: la primera inferencia compila los shaders de WebGL.
  alProgreso?.(0.93, "Calentando la GPU");
  const calentar = document.createElement("canvas");
  calentar.width = tamEntrada;
  calentar.height = tamEntrada;
  try {
    await inferir(cargada, calentar);
  } catch (e) {
    modelo.dispose();
    throw new ErrorModelo("formato", `El modelo cargó, pero falló la primera inferencia: ${(e as Error).message}`);
  }
  red = cargada;

  const clasificar: Clasificador["clasificar"] = async (canvas) => {
    const { probs: datos, ms } = await inferir(cargada, canvas);
    const suma = datos.reduce((a, b) => a + b, 0);
    const sonProbabilidades = datos.every((v) => v >= 0 && v <= 1) && Math.abs(suma - 1) < 0.02;
    const p = sonProbabilidades ? datos : softmax(datos);
    const canon: [number, number, number] = [0, 0, 0];
    p.slice(0, 3).forEach((v, i) => (canon[posiciones[i]] = v));
    return { probs: canon, ms };
  };

  alProgreso?.(1, "Listo");
  return {
    tamEntrada,
    backend: tf.getBackend(),
    formato,
    version: tarjeta?.version ?? null,
    etiquetas,
    clasificar,
  };
}

/** Mide la latencia de la red en este equipo (mediana y p95 de n inferencias). */
export async function medirLatencia(c: Clasificador, n = 40) {
  const canvas = document.createElement("canvas");
  canvas.width = c.tamEntrada;
  canvas.height = c.tamEntrada;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(c.tamEntrada, c.tamEntrada);
  const tiempos: number[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < img.data.length; j++) img.data[j] = (j * 31 + i * 7) & 255;
    ctx.putImageData(img, 0, 0);
    const { ms } = await c.clasificar(canvas);
    tiempos.push(ms);
  }
  tiempos.sort((a, b) => a - b);
  const q = (f: number) => tiempos[Math.min(tiempos.length - 1, Math.floor(f * tiempos.length))];
  return { mediana: q(0.5), p95: q(0.95), n, backend: c.backend };
}
