/**
 * camara.ts · getUserMedia y recorte fijo.
 *
 * El celular entra como webcam (DroidCam / Iriun) y el sitio la lee con
 * getUserMedia. El recorte cuadrado cubre solo la placa; se ajusta una vez en
 * pantalla y queda guardado. /demo y /capturar usan exactamente el mismo
 * recorte y el mismo dibujo a 96×96, para que la red vea en la demostración lo
 * mismo que vio al aprender.
 */

/** Recorte normalizado: centro relativo al ancho/alto del video y lado relativo al lado corto. */
export interface Recorte {
  cx: number;
  cy: number;
  lado: number;
}

export const RECORTE_INICIAL: Recorte = { cx: 0.5, cy: 0.5, lado: 0.8 };
const CLAVE_CAMARA = "cora.camara.v1";

export function camaraSoportada(): boolean {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

export function leerCamaraGuardada(): string | null {
  try {
    return localStorage.getItem(CLAVE_CAMARA);
  } catch {
    return null;
  }
}

export function guardarCamara(id: string): void {
  try {
    localStorage.setItem(CLAVE_CAMARA, id);
  } catch {
    /* ignora */
  }
}

/** Ajusta el recorte para que el cuadrado quepa completo dentro del cuadro. */
export function limitarRecorte(r: Recorte, vw: number, vh: number): Recorte {
  const corto = Math.min(vw, vh);
  const lado = Math.min(1, Math.max(0.15, r.lado));
  const s = lado * corto;
  const mx = s / 2 / vw;
  const my = s / 2 / vh;
  return {
    lado,
    cx: Math.min(1 - mx, Math.max(mx, r.cx)),
    cy: Math.min(1 - my, Math.max(my, r.cy)),
  };
}

/** Rectángulo del recorte en píxeles del video. */
export function rectRecorte(r: Recorte, vw: number, vh: number) {
  const l = limitarRecorte(r, vw, vh);
  const s = l.lado * Math.min(vw, vh);
  return { x: l.cx * vw - s / 2, y: l.cy * vh - s / 2, s };
}

/** Dibuja el recorte reducido a tam×tam en el canvas. Devuelve false si el video aún no tiene cuadro. */
export function dibujarRecorte(
  video: HTMLVideoElement,
  r: Recorte,
  canvas: HTMLCanvasElement,
  tam: number,
): boolean {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh || video.readyState < 2) return false;
  if (canvas.width !== tam) canvas.width = tam;
  if (canvas.height !== tam) canvas.height = tam;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  const { x, y, s } = rectRecorte(r, vw, vh);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(video, x, y, s, s, 0, 0, tam, tam);
  return true;
}

export async function abrirCamara(deviceId?: string | null): Promise<MediaStream> {
  const video: MediaTrackConstraints = {
    width: { ideal: 640 },
    height: { ideal: 480 },
    frameRate: { ideal: 30 },
  };
  if (deviceId) video.deviceId = { exact: deviceId };
  try {
    return await navigator.mediaDevices.getUserMedia({ video, audio: false });
  } catch (e) {
    // La cámara guardada ya no existe: intenta con cualquiera.
    if (deviceId && e instanceof DOMException && e.name === "OverconstrainedError") {
      return navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 } }, audio: false });
    }
    throw e;
  }
}

export async function listarCamaras(): Promise<MediaDeviceInfo[]> {
  const todos = await navigator.mediaDevices.enumerateDevices();
  return todos.filter((d) => d.kind === "videoinput");
}

export function detenerCamara(stream: MediaStream | null | undefined): void {
  stream?.getTracks().forEach((t) => t.stop());
}

export async function permisoCamaraConcedido(): Promise<boolean> {
  try {
    const p = await navigator.permissions.query({ name: "camera" as PermissionName });
    return p.state === "granted";
  } catch {
    return false;
  }
}

export function mensajeErrorCamara(e: unknown): string {
  if (e instanceof DOMException) {
    if (e.name === "NotAllowedError") return "El navegador no dio permiso para usar la cámara.";
    if (e.name === "NotFoundError") return "No se encontró ninguna cámara. ¿Está abierto el cliente de DroidCam?";
    if (e.name === "NotReadableError") return "La cámara está ocupada por otra aplicación.";
    if (e.name === "SecurityError") return "La cámara solo funciona en HTTPS o en localhost.";
  }
  return "No se pudo abrir la cámara.";
}
