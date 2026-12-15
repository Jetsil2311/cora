import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

/** Extensiones de imagen que el navegador sabe abrir. */
const IMAGENES = /\.(jpe?g|png|webp|gif|bmp|avif)$/i;

/**
 * GET /vacio_refs.json → { "archivos": ["placa1.jpg", …] }
 *
 * El navegador no puede listar una carpeta de public/, así que esta ruta lee
 * public/vacio_refs/ y devuelve los nombres de las fotos de la placa vacía.
 * Con `npm run build` se genera una sola vez (salida estática): si agregas fotos,
 * vuelve a compilar. Con `npm run dev` se lee en cada petición.
 */
export async function GET() {
  const carpeta = path.join(process.cwd(), "public", "vacio_refs");
  const archivos = existsSync(carpeta)
    ? readdirSync(carpeta)
        .filter((a) => IMAGENES.test(a))
        .sort()
    : [];
  return Response.json({ archivos });
}
