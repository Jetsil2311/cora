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
 *  · cargarModelo(alProgreso?): carga una sola vez, calienta la GPU y prepara las
 *    referencias de «vacío» (public/vacio_refs/).
 *  · predecir(fuente): probabilidades crudas del modelo y el tiempo real de la inferencia.
 *  · huella(fuente): huellas por zona (6×6 zonas × 192) de una capa intermedia, normalizadas.
 *  · Clasificador.clasificar(canvas): «vacio», «organico» o «inorganico» con su puntuación.
 *    Vacío se decide por parecido con las referencias, zona por zona (lib/vacio.ts);
 *    lo demás, la red.
 * Los umbrales del ciclo de la demo viven en decision.ts.
 */
import type { GraphModel } from "@tensorflow/tfjs-converter";
import type { Tensor, Tensor2D } from "@tensorflow/tfjs-core";
import type { LayersModel } from "@tensorflow/tfjs-layers";
import { CLASES, claseDesdeEtiqueta, type Probabilidades } from "./clases";
import { cargarImagen, cargarReferencias, recorteCentral, type ReferenciasVacio } from "./referencias-vacio";
import { RUTA_MODELO, RUTA_TARJETA_MODELO, TAMANO_ENTRADA } from "./sitio";
import { CAPA_PARCHES, combinar, type ClaseFinal, type InfoVacio } from "./vacio";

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

/** Resultado de Clasificador.clasificar(). */
export interface Clasificacion {
  /** Probabilidades para la demo, en orden canónico. Si es «vacío» por parecido: [0, 0, 1]. */
  probs: Probabilidades;
  /** Probabilidades de la red sin la regla de vacío (orden canónico). */
  probsRed: Probabilidades;
  ms: number;
  /** La clase final: vacío por parecido con las referencias o, si no, la de la red. */
  clase: ClaseFinal;
  /** Vacío: la similitud coseno. Orgánico / inorgánico: la probabilidad de la red. */
  puntuacion: number;
  /** Similitud con las referencias y el umbral usado. */
  vacio: InfoVacio;
}

/** Qué referencias de vacío quedaron cargadas (para mostrarlo en pantalla). */
export type EstadoReferencias = ReferenciasVacio & {
  /** Zonas en el banco (fotos × zonas por foto). */
  cuantas: number;
  /** Zonas por lado del mapa (6 con entrada de 96). */
  lado: number;
  /** Tiempo que tomó calcular el banco, en ms. */
  ms: number;
};

export interface Clasificador {
  /** Lado de la imagen de entrada que espera la red (96 en el plan). */
  tamEntrada: number;
  backend: string;
  formato: "graph-model" | "layers-model";
  version: string | null;
  etiquetas: string[];
  clasificar(fuente: HTMLCanvasElement): Promise<Clasificacion>;
  /** Huellas por zona, aplanadas [zonas × canales], cada zona L2-normalizada (null si el modelo no deja leerlas). */
  huella(fuente: FuentePixeles): Promise<Float32Array | null>;
  /** true si se pueden leer las huellas (si no, «vacío» depende solo de la red). */
  conHuella: boolean;
  /** Referencias de vacío cargadas al inicio. */
  referencias: EstadoReferencias;
  /**
   * Suma cuadros de la placa vacía (tomados en vivo) al banco y los guarda en este
   * navegador para la próxima carga. Devuelve cuántas fotos aprendidas hay en total.
   */
  aprenderVacio(cuadros: HTMLCanvasElement[]): Promise<number>;
  /** Fotos de la placa vacía aprendidas en este navegador. */
  aprendidas: number;
}

/** Fotos de placa vacía aprendidas en vivo (data URL PNG de 96×96), en localStorage. */
const CLAVE_APRENDIDAS = "cora.vacio.aprendidas";
/** Máximo guardado: las más nuevas se quedan (unos 20 KB cada una). */
const MAX_APRENDIDAS = 120;

function leerAprendidas(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE_APRENDIDAS) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Borra las fotos aprendidas en este navegador (se nota al recargar). */
export function olvidarAprendidas() {
  localStorage.removeItem(CLAVE_APRENDIDAS);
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
  /**
   * Cómo sacar las huellas por zona (CAPA_PARCHES) en la misma pasada que las probabilidades:
   *  · graph-model: nombre del nodo de la capa y nombre de la salida.
   *  · layers-model: un modelo con dos salidas que comparte los pesos.
   *  · null: este modelo no lo permite.
   */
  huella:
    | { tipo: "grafo"; nodo: string; salida: string }
    | { tipo: "capas"; modelo: LayersModel }
    | null;
  /** Banco de referencias en la GPU: [zonas, canales], cada fila normalizada. null sin fotos. */
  banco: Tensor2D | null;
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
 * Preprocesado (el mismo para la predicción y para el embedding): fromPixels →
 * 96×96 (solo si hace falta) → float32 → normalización si no va dentro del modelo
 * → lote de 1. Llamar dentro de tf.tidy.
 */
function entrada(r: RedCargada, fuente: FuentePixeles): Tensor {
  const { tf, tamEntrada, normalizacionIncluida } = r;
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
  return tf.expandDims(x, 0);
}

/** La red sobre un lote ya preprocesado: [probabilidades, mapa de huellas 4D o nada]. Dentro de tf.tidy. */
function correr(r: RedCargada, x: Tensor): [Tensor, Tensor | null] {
  const { tf, modelo } = r;
  if (r.huella?.tipo === "grafo") {
    const [h, y] = (modelo as GraphModel).execute(x, [r.huella.nodo, r.huella.salida]) as Tensor[];
    return [y, h];
  }
  if (r.huella?.tipo === "capas") {
    const [h, y] = r.huella.modelo.predict(x) as Tensor[];
    return [y, h];
  }
  const y = modelo.predict(x);
  return [Array.isArray(y) ? y[0] : y instanceof tf.Tensor ? y : Object.values(y)[0], null];
}

/** [lote, alto, ancho, canales] → [lote·alto·ancho, canales], cada zona con largo 1 (L2). Dentro de tf.tidy. */
function zonasNormalizadas(r: RedCargada, h: Tensor): Tensor2D {
  const { tf } = r;
  const C = h.shape[h.shape.length - 1]!;
  const z = tf.reshape(h, [-1, C]) as Tensor2D;
  return tf.div(z, tf.add(tf.norm(z, "euclidean", 1, true), 1e-8)) as Tensor2D;
}

/**
 * Una inferencia: preprocesado → red → probabilidades y, en la misma pasada, el
 * mapa de parecidos con el banco (para cada zona, su mejor coincidencia: un
 * producto de matrices en la GPU). Todo lo intermedio se libera en tf.tidy.
 */
async function inferir(r: RedCargada, fuente: FuentePixeles): Promise<Prediccion & { mapa: number[] | null }> {
  const { tf } = r;
  const t0 = performance.now();
  const [salida, mapa] = tf.tidy((): Tensor[] => {
    const [y, h] = correr(r, entrada(r, fuente));
    if (!h || !r.banco) return [y];
    // [zonas, canales] × [banco, canales]ᵀ → [zonas, banco] → mejor de cada zona → [zonas]
    const parecidos = tf.matMul(zonasNormalizadas(r, h), r.banco, false, true);
    return [y, tf.max(parecidos, 1)];
  });
  try {
    // data() espera a que la GPU termine: el tiempo medido es el real.
    const probs = Array.from(await salida.data()) as number[];
    const m = mapa ? (Array.from(await mapa.data()) as number[]) : null;
    return { probs, mapa: m, ms: performance.now() - t0 };
  } finally {
    salida.dispose();
    mapa?.dispose();
  }
}

/** Huellas por zona de varias imágenes, por lotes: [imágenes·zonas, canales] normalizado. null si el modelo no las da. */
async function zonasDe(r: RedCargada, fuentes: FuentePixeles[], lote = 16): Promise<Tensor2D | null> {
  const { tf } = r;
  if (!r.huella || !fuentes.length) return null;
  const partes: Tensor2D[] = [];
  for (let i = 0; i < fuentes.length; i += lote) {
    partes.push(
      tf.tidy(() => {
        const x = tf.concat(fuentes.slice(i, i + lote).map((f) => entrada(r, f)), 0);
        return zonasNormalizadas(r, correr(r, x)[1]!);
      }),
    );
    await tf.nextFrame(); // deja respirar a la página mientras carga
  }
  const todo = tf.concat(partes, 0);
  partes.forEach((p) => p.dispose());
  return todo;
}

/** Busca en model.json el nodo de CAPA_PARCHES (p. ej. «…/block_13_expand_relu_1/Relu6»). */
function buscarNodoHuella(manifiesto: unknown): string | null {
  const nodos = (manifiesto as { modelTopology?: { node?: { name: string; op: string }[] } })?.modelTopology?.node;
  if (!Array.isArray(nodos)) return null;
  // Por nombre: el convertidor suele fundir la ReLU6 con la convolución (op «_FusedConv2D»).
  return nodos.find((n) => n.op !== "Const" && n.name.includes(`/${CAPA_PARCHES}`) && /Relu6?$/.test(n.name))?.name ?? null;
}

/** Para un layers-model: un modelo con dos salidas (CAPA_PARCHES y probabilidades) que comparte pesos. */
async function modeloConHuella(modelo: LayersModel): Promise<LayersModel | null> {
  const capa = modelo.layers.find((l) => l.name.startsWith(CAPA_PARCHES));
  if (!capa) return null; // p. ej. Teachable Machine anida la base en otro modelo
  try {
    const { model } = await import("@tensorflow/tfjs-layers");
    const salidaCapa = capa.output;
    if (Array.isArray(salidaCapa)) return null;
    return model({ inputs: modelo.inputs, outputs: [salidaCapa, modelo.outputs[0]] });
  } catch {
    return null;
  }
}

/** Huellas por zona de una imagen con la red ya cargada (aplanadas, cada zona L2). null si el modelo no lo permite. */
export async function huella(fuente: FuentePixeles): Promise<Float32Array | null> {
  if (!red) throw new ErrorModelo("sin-cargar", "La red todavía no está cargada: espera a que termine cargarModelo().");
  const z = await zonasDe(red, [fuente]);
  if (!z) return null;
  try {
    return (await z.data()) as Float32Array;
  } finally {
    z.dispose();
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

  // ¿De dónde salen las huellas por zona? (para la clase «vacío» por parecido)
  let infoHuella: RedCargada["huella"] = null;
  if (formato === "graph-model") {
    const nodo = buscarNodoHuella(manifiesto);
    const salida = (modelo as GraphModel).outputNodes[0];
    if (nodo && salida) infoHuella = { tipo: "grafo", nodo, salida };
  } else {
    const conH = await modeloConHuella(modelo as LayersModel);
    if (conH) infoHuella = { tipo: "capas", modelo: conH };
  }
  const cargada: RedCargada = { tf, modelo, tamEntrada, normalizacionIncluida, huella: infoHuella, banco: null };

  // Calentamiento: la primera inferencia compila los shaders de WebGL.
  alProgreso?.(0.93, "Calentando la GPU");
  const calentar = document.createElement("canvas");
  calentar.width = tamEntrada;
  calentar.height = tamEntrada;
  try {
    await inferir(cargada, calentar);
  } catch (e) {
    if (cargada.huella) {
      // Si falla solo la lectura de las huellas, la red sigue sirviendo sin la regla de vacío.
      console.warn("No se pudieron leer las huellas por zona; «vacío» queda en manos de la red.", e);
      cargada.huella = null;
    }
    try {
      await inferir(cargada, calentar);
    } catch (e2) {
      modelo.dispose();
      throw new ErrorModelo("formato", `El modelo cargó, pero falló la primera inferencia: ${(e2 as Error).message}`);
    }
  }
  red = cargada;

  // Referencias de la placa vacía: public/vacio_refs/ → banco de huellas por zona en la GPU.
  // Nunca falla la carga: sin fotos (o si algo falla), «vacío» queda en manos de la red.
  alProgreso?.(0.95, "Preparando referencias de vacío");
  let refs: ReferenciasVacio = { fotos: [], fallidas: [], aumentadas: false, lienzos: [] };
  let lado = 0;
  const t0Banco = performance.now();
  if (cargada.huella) {
    try {
      refs = await cargarReferencias(tamEntrada);
      cargada.banco = await zonasDe(cargada, refs.lienzos);
      lado = Math.round(Math.sqrt((cargada.banco?.shape[0] ?? 0) / Math.max(1, refs.lienzos.length)));
    } catch (e) {
      console.warn("No se pudieron preparar las referencias de vacío.", e);
    }
    if (!refs.fotos.length) console.info("Sin fotos en /vacio_refs/: «vacío» queda en manos de la red.");
  }
  // Fotos aprendidas en vivo en este navegador (botón «Aprender placa vacía» de /demo).
  let aprendidas = leerAprendidas();
  if (cargada.huella && aprendidas.length) {
    try {
      const lienzos = (await Promise.all(aprendidas.map((u) => cargarImagen(u).catch(() => null))))
        .filter((x): x is HTMLImageElement => x != null)
        .map((img) => recorteCentral(img, tamEntrada));
      sumarAlBanco(cargada, await zonasDe(cargada, lienzos));
    } catch (e) {
      console.warn("No se pudieron cargar las fotos aprendidas.", e);
    }
  }
  const msBanco = performance.now() - t0Banco;

  const aprenderVacio: Clasificador["aprenderVacio"] = async (cuadros) => {
    if (!cargada.huella || !cuadros.length) return aprendidas.length;
    sumarAlBanco(cargada, await zonasDe(cargada, cuadros));
    aprendidas = [...aprendidas, ...cuadros.map((c) => c.toDataURL("image/png"))].slice(-MAX_APRENDIDAS);
    try {
      localStorage.setItem(CLAVE_APRENDIDAS, JSON.stringify(aprendidas));
    } catch (e) {
      console.warn("No cupieron las fotos aprendidas en el almacenamiento; quedan solo hasta recargar.", e);
    }
    return aprendidas.length;
  };

  const clasificar: Clasificador["clasificar"] = async (canvas) => {
    const { probs: datos, mapa, ms } = await inferir(cargada, canvas);
    const suma = datos.reduce((a, b) => a + b, 0);
    const sonProbabilidades = datos.every((v) => v >= 0 && v <= 1) && Math.abs(suma - 1) < 0.02;
    const p = sonProbabilidades ? datos : softmax(datos);
    const canon: [number, number, number] = [0, 0, 0];
    p.slice(0, 3).forEach((v, i) => (canon[posiciones[i]] = v));
    // Regla de vacío: parecido con las referencias; si no llega al umbral, decide la red.
    const r = combinar(canon, mapa);
    return { ...r, probsRed: canon, ms };
  };

  alProgreso?.(1, "Listo");
  return {
    tamEntrada,
    backend: tf.getBackend(),
    formato,
    version: tarjeta?.version ?? null,
    etiquetas,
    clasificar,
    huella,
    conHuella: cargada.huella != null,
    referencias: { ...refs, cuantas: cargada.banco?.shape[0] ?? 0, lado, ms: msBanco },
    aprenderVacio,
    aprendidas: aprendidas.length,
  };
}

/** Agrega zonas nuevas al banco de la GPU (y libera el anterior). */
function sumarAlBanco(r: RedCargada, nuevas: Tensor2D | null) {
  if (!nuevas) return;
  if (!r.banco) {
    r.banco = nuevas;
    return;
  }
  const viejo = r.banco;
  r.banco = r.tf.concat([viejo, nuevas], 0);
  viejo.dispose();
  nuevas.dispose();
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
