/**
 * referencias-vacio.ts · carga las fotos de la placa vacía y calcula sus huellas.
 *
 * 1. Pide /vacio_refs.json (la lista de public/vacio_refs/, hecha al compilar).
 * 2. Carga cada foto, la recorta al cuadrado central y la reduce a la entrada de la red.
 * 3. Si hay pocas fotos, cada una se multiplica con aumentos ligeros (ver AUMENTOS).
 * 4. La función `huella` (en modelo.ts) convierte cada imagen en un vector de 1280
 *    números normalizado; esos vectores son las referencias. Viven en memoria: son
 *    unos pocos KB y se calculan en milisegundos, así que no vale la pena IndexedDB.
 */
import { AUMENTAR_SI_HAY_MENOS_DE, CARPETA_REFERENCIAS, RUTA_LISTA_REFERENCIAS } from "./vacio";

export interface ReferenciasVacio {
  /** Huellas normalizadas, una por imagen (original o aumentada). */
  huellas: Float32Array[];
  /** Nombres de las fotos que se cargaron bien. */
  fotos: string[];
  /** Fotos que no se pudieron cargar. */
  fallidas: string[];
  /** true si se usaron aumentos (pocas fotos). */
  aumentadas: boolean;
  /** Las imágenes que entraron a la red (para verlas en /calibrar). */
  lienzos: HTMLCanvasElement[];
}

/** Lista de archivos de public/vacio_refs/. Vacía si no hay carpeta o no hay red. */
export async function listarReferencias(): Promise<string[]> {
  try {
    const r = await fetch(RUTA_LISTA_REFERENCIAS, { cache: "no-cache" });
    if (!r.ok) return [];
    const j = (await r.json()) as { archivos?: unknown };
    return Array.isArray(j.archivos) ? j.archivos.filter((a): a is string => typeof a === "string") : [];
  } catch {
    return [];
  }
}

/** Carga una imagen desde una URL o un archivo (respeta la orientación EXIF de las fotos del celular). */
export function cargarImagen(fuente: string | Blob): Promise<HTMLImageElement> {
  return new Promise((resolver, rechazar) => {
    const img = new Image();
    const url = typeof fuente === "string" ? fuente : URL.createObjectURL(fuente);
    img.onload = () => {
      if (typeof fuente !== "string") URL.revokeObjectURL(url);
      resolver(img);
    };
    img.onerror = () => {
      if (typeof fuente !== "string") URL.revokeObjectURL(url);
      rechazar(new Error(`No se pudo cargar la imagen ${typeof fuente === "string" ? fuente : ""}`));
    };
    img.src = url;
  });
}

/**
 * Dibuja el cuadrado central de la imagen reducido a tam×tam, igual que el recorte
 * de la cámara (mismo suavizado). Una foto que ya es de 96×96 (de /capturar) pasa tal cual.
 */
export function recorteCentral(img: CanvasImageSource & { width: number; height: number }, tam: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = tam;
  c.height = tam;
  const ctx = c.getContext("2d")!;
  const lado = Math.min(img.width, img.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, tam, tam);
  return c;
}

// ───────────── aumentos ligeros ─────────────

interface Aumento {
  volteoH?: boolean;
  volteoV?: boolean;
  /** Giro en grados. */
  giro?: number;
  /** Fracción del lado que se conserva (recorte central y vuelta a ampliar). */
  recorte?: number;
  /** Multiplica el brillo (1 = igual). */
  brillo?: number;
  /** Multiplica el contraste alrededor de 128 (1 = igual). */
  contraste?: number;
}

/**
 * Variantes de cada foto mientras haya pocas. Son cambios que la cámara del bote
 * de verdad produce: luz distinta, la placa un poco girada o desplazada.
 */
const AUMENTOS: Aumento[] = [
  {}, // la original
  { volteoH: true },
  { volteoV: true },
  { giro: 6 },
  { giro: -6 },
  { recorte: 0.9 },
  { recorte: 0.8 },
  { brillo: 1.15 },
  { brillo: 0.85 },
  { contraste: 1.2 },
  { contraste: 0.8 },
  { volteoH: true, brillo: 0.9, contraste: 1.1 },
  { giro: 4, recorte: 0.9, brillo: 1.1 },
  { volteoV: true, giro: -4, contraste: 0.9 },
];

/** Aplica un aumento a un lienzo tam×tam. Brillo y contraste se hacen a mano (ctx.filter no existe en Safari viejo). */
function aumentar(base: HTMLCanvasElement, a: Aumento): HTMLCanvasElement {
  const tam = base.width;
  const c = document.createElement("canvas");
  c.width = tam;
  c.height = tam;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Geometría: todo alrededor del centro.
  const rad = ((a.giro ?? 0) * Math.PI) / 180;
  // Al girar, se amplía lo justo para que no queden esquinas vacías.
  const cubrir = Math.abs(Math.cos(rad)) + Math.abs(Math.sin(rad));
  const escala = cubrir / (a.recorte ?? 1);
  ctx.translate(tam / 2, tam / 2);
  ctx.rotate(rad);
  ctx.scale((a.volteoH ? -1 : 1) * escala, (a.volteoV ? -1 : 1) * escala);
  ctx.drawImage(base, -tam / 2, -tam / 2, tam, tam);
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // Color: v' = (v·brillo − 128)·contraste + 128
  const brillo = a.brillo ?? 1;
  const contraste = a.contraste ?? 1;
  if (brillo !== 1 || contraste !== 1) {
    const img = ctx.getImageData(0, 0, tam, tam);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      for (let k = 0; k < 3; k++) d[i + k] = (d[i + k] * brillo - 128) * contraste + 128; // Uint8Clamped recorta solo
    }
    ctx.putImageData(img, 0, 0);
  }
  return c;
}

/** Las variantes de una foto: solo la original si ya hay suficientes fotos. */
export function variantes(base: HTMLCanvasElement, conAumentos: boolean): HTMLCanvasElement[] {
  return conAumentos ? AUMENTOS.map((a) => aumentar(base, a)) : [base];
}

/**
 * Carga todas las referencias y calcula sus huellas con `huella` (la red ya cargada).
 * Nunca lanza: sin fotos, devuelve cero huellas y la clase «vacío» queda en manos de la red.
 */
export async function cargarReferencias(
  tam: number,
  huella: (c: HTMLCanvasElement) => Promise<Float32Array>,
): Promise<ReferenciasVacio> {
  const archivos = await listarReferencias();
  const fotos: string[] = [];
  const fallidas: string[] = [];
  const bases: HTMLCanvasElement[] = [];
  for (const a of archivos) {
    try {
      const img = await cargarImagen(CARPETA_REFERENCIAS + encodeURIComponent(a));
      bases.push(recorteCentral(img, tam));
      fotos.push(a);
    } catch {
      fallidas.push(a);
    }
  }
  const aumentadas = bases.length > 0 && bases.length < AUMENTAR_SI_HAY_MENOS_DE;
  const lienzos = bases.flatMap((b) => variantes(b, aumentadas));
  const huellas: Float32Array[] = [];
  for (const l of lienzos) huellas.push(await huella(l));
  return { huellas, fotos, fallidas, aumentadas, lienzos };
}
