/**
 * kit.ts · lee public/kit-esp32/ al compilar: tamaños, SHA-256 y el ZIP.
 * Usa lectura síncrona para que la página y el ZIP se generen estáticos, sin base de datos.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { zipSync, type Zippable } from "fflate";
import { cacheLife } from "next/cache";

const RAIZ = path.join(process.cwd(), "public", "kit-esp32");

export interface ArchivoKit {
  ruta: string;
  que: string;
  /** Lo genera exportar.ipynb a partir del modelo entrenado. */
  generado?: boolean;
}

export const ARCHIVOS_KIT: ArchivoKit[] = [
  { ruta: "modelo_int8.tflite", que: "La red cuantizada a enteros de 8 bits", generado: true },
  { ruta: "esp32_clasificador/modelo.h", que: "La misma red como arreglo C, ya dentro del sketch", generado: true },
  { ruta: "esp32_clasificador/esp32_clasificador.ino", que: "Sketch de ejemplo: cámara, red y una función alResultado()" },
  { ruta: "esp32_clasificador/config.h", que: "Placa, pines de la cámara y recorte" },
  { ruta: "etiquetas.txt", que: "Orden de las clases: organico, inorganico, vacio" },
  { ruta: "tarjeta.json", que: "Entrada 96×96×3 uint8, normalización incluida, precisión medida y versión" },
  { ruta: "LEEME.md", que: "Placas probadas, versión de la biblioteca y problemas conocidos" },
];

export interface EstadoArchivo extends ArchivoKit {
  existe: boolean;
  bytes: number;
  sha256: string | null;
}

export function leerKit(): EstadoArchivo[] {
  return ARCHIVOS_KIT.map((a) => {
    const abs = path.join(RAIZ, a.ruta);
    if (!existsSync(abs)) return { ...a, existe: false, bytes: 0, sha256: null };
    const datos = readFileSync(abs);
    return { ...a, existe: true, bytes: datos.length, sha256: createHash("sha256").update(datos).digest("hex") };
  });
}

export function textoKit(ruta: string): string | null {
  const abs = path.join(RAIZ, ruta);
  return existsSync(abs) ? readFileSync(abs, "utf8") : null;
}

/** Carpeta raíz dentro del ZIP. */
export const CARPETA_ZIP = "wi-jean-kit-esp32";

/** ZIP con todo lo que exista del kit, dentro de una carpeta wi-jean-kit-esp32/. */
export function zipKit(): Uint8Array {
  const fecha = new Date("2026-01-01T00:00:00Z");
  const contenido: Zippable = {};
  for (const a of leerKit()) {
    if (!a.existe) continue;
    contenido[`${CARPETA_ZIP}/${a.ruta}`] = [new Uint8Array(readFileSync(path.join(RAIZ, a.ruta))), { mtime: fecha }];
  }
  return zipSync(contenido, { level: 9, mtime: fecha });
}

export function formatoBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

/**
 * Versiones en caché para la página y la ruta del ZIP: los archivos no cambian
 * después de compilar, así que se leen una vez y quedan en la salida estática.
 */
/** La red para el navegador (TF.js), tal como la carga /demo. */
const ARCHIVOS_WEB = [
  { ruta: "model.json", que: "Arquitectura y lista de pesos" },
  { ruta: "group1-shard1of1.bin", que: "Pesos en float16" },
];

export function leerModeloWeb() {
  const raiz = path.join(process.cwd(), "public", "model");
  return ARCHIVOS_WEB.map((a) => {
    const abs = path.join(raiz, a.ruta);
    if (!existsSync(abs)) return { ...a, existe: false, bytes: 0, sha256: null as string | null };
    const datos = readFileSync(abs);
    return { ...a, existe: true, bytes: datos.length, sha256: createHash("sha256").update(datos).digest("hex") as string | null };
  });
}

export async function kitEnCache() {
  "use cache";
  cacheLife("max");
  const archivos = leerKit();
  const web = leerModeloWeb();
  const zipBytes = zipKit().length;
  const codigo = ["esp32_clasificador/esp32_clasificador.ino", "esp32_clasificador/config.h", "LEEME.md"]
    .map((ruta) => ({ nombre: ruta.split("/").pop()!, texto: textoKit(ruta) }))
    .filter((a): a is { nombre: string; texto: string } => a.texto != null);
  return { archivos, web, zipBytes, codigo, tarjeta: textoKit("tarjeta.json") };
}

export async function zipKitEnCache(): Promise<Uint8Array> {
  "use cache";
  cacheLife("max");
  return zipKit();
}
