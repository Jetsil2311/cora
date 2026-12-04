/**
 * ajustes.ts · todo lo que la demo, /presentacion y /capturar recuerdan entre recargas.
 *
 * Las claves conservan el prefijo «cora.» del nombre anterior del proyecto para no
 * perder el recorte, el umbral ni el historial ya guardados en las laptops.
 */
import { RECORTE_INICIAL, type Recorte } from "./camara";
import type { Clase } from "./clases";
import type { Grupo } from "./fotos";
import type { FilaHistorial } from "./historial";
import { crearAlmacen } from "./usar-persistido";

const numero = (min: number, max: number, def: number) => (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;
const booleano = (def: boolean) => (v: unknown) => (typeof v === "boolean" ? v : def);

export const UMBRAL = crearAlmacen("cora.umbral", 0.8, numero(0.5, 0.99, 0.8));
export const SIMULADOR = crearAlmacen("cora.simulador", false, booleano(false));
export const AUTOMATICO = crearAlmacen("cora.auto", true, booleano(true));

export const RECORTE = crearAlmacen<Recorte>("cora.recorte.v1", RECORTE_INICIAL, (v) => {
  const r = v as Partial<Recorte> | null;
  return r && [r.cx, r.cy, r.lado].every((x) => typeof x === "number" && Number.isFinite(x))
    ? { cx: r.cx!, cy: r.cy!, lado: r.lado! }
    : RECORTE_INICIAL;
});

export const HISTORIAL = crearAlmacen<FilaHistorial[]>("cora.historial.v1", [], (v) =>
  Array.isArray(v)
    ? // Un ciclo que quedó «en curso» al recargar ya no va a terminar.
      (v as FilaHistorial[]).map((f) => (f.resultado === "en curso" ? { ...f, resultado: "cancelado" as const } : f))
    : [],
);

export const CAPTURA_CLASE = crearAlmacen<Clase>("cora.captura.clase", "organico", (v) =>
  v === "organico" || v === "inorganico" || v === "vacio" ? v : "organico",
);
export const CAPTURA_GRUPO = crearAlmacen<Grupo>("cora.captura.grupo", "entrenar", (v) =>
  v === "probar" ? "probar" : "entrenar",
);
export const CAPTURA_OBJETO = crearAlmacen("cora.captura.objeto", 1, numero(1, 999, 1));

export type TemaEscenario = "oscuro" | "claro";
export const TEMA_PRESENTACION = crearAlmacen<TemaEscenario>("cora.presentacion.tema", "oscuro", (v) =>
  v === "claro" ? "claro" : "oscuro",
);
