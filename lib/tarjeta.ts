/**
 * tarjeta.ts · cifras del modelo.
 *
 * Fuente única: public/model/tarjeta.json, que escribe exportar.ipynb junto al
 * modelo. La portada y /modelo la leen al compilar; /demo la lee al cargar la
 * red. Mientras un valor sea null, el sitio muestra la meta marcada como meta,
 * nunca un número inventado.
 */
import crudo from "@/public/model/tarjeta.json";
import type { Clase } from "./clases";

type PorClase<T> = Record<Clase, T>;

export interface Tarjeta {
  nombre: string;
  version: string | null;
  estado: "pendiente" | "medido";
  fecha: string | null;
  clases: string[];
  normalizacion_incluida: boolean;
  entrada: { alto: number; ancho: number; canales: number };
  arquitectura: { base: string; alpha: number; pesos: string; dropout: number; salidas: number };
  entrenamiento: Record<"fase1" | "fase2", { epocas: string; tasa: number; detalle: string }>;
  datos: {
    medido: boolean;
    publico: { nombre: string; por_clase: PorClase<number> };
    objetos: PorClase<number>;
    propias_entrenar: PorClase<number>;
    propias_probar: PorClase<number>;
  };
  prueba_objetos_nuevos: {
    fotos: number | null;
    precision: number | null;
    inorganico_como_organico: number | null;
    por_clase: PorClase<number | null>;
    /** Conteos 3×3: filas = clase real, columnas = predicción, en orden orgánico, inorgánico, vacío. */
    matriz: number[][] | null;
  };
  validacion: { precision: number | null };
  tamano_kb: { tfjs: number | null; tflite_int8: number | null };
  latencia_ms: { mediana: number | null; equipo: string | null };
  paridad: { max_diferencia_colab_sitio: number | null; precision_int8: number | null };
}

export const TARJETA = crudo as Tarjeta;

/** Metas del plan (sección 09 · validación). */
export const METAS = {
  precision: 0.9,
  inorganicoComoOrganico: 0.05,
  latenciaMs: 100,
  diferenciaColabSitio: 0.03,
  tamanoTfliteKb: 1024,
} as const;

export interface CifraMostrada {
  /** Qué mide, en pocas palabras. */
  titulo: string;
  valor: string;
  unidad: string;
  medido: boolean;
  /** Cómo se midió, o "Meta" mientras no haya medición. */
  nota: string;
}

/** 0.05 → "5", 0.043 → "4.3", 0.912 → "91". */
const pct = (x: number) => {
  const v = x * 100;
  return String(v >= 10 ? Math.round(v) : Math.round(v * 10) / 10);
};

/** Las tres cifras de la portada: precisión con objetos nuevos, contaminación del orgánico y latencia. */
export function cifrasPrincipales(t: Tarjeta = TARJETA): CifraMostrada[] {
  const p = t.prueba_objetos_nuevos;
  const fotos = p.fotos ? `Con ${p.fotos} fotos de objetos que la red nunca vio` : "Con objetos que la red nunca vio";
  return [
    {
      titulo: "Aciertos con objetos nuevos",
      ...(p.precision != null
        ? { valor: pct(p.precision), unidad: "%", medido: true, nota: fotos }
        : { valor: `≥ ${pct(METAS.precision)}`, unidad: "%", medido: false, nota: "Meta del plan, aún sin medir" }),
    },
    {
      titulo: "Inorgánico tomado como orgánico",
      ...(p.inorganico_como_organico != null
        ? { valor: pct(p.inorganico_como_organico), unidad: "%", medido: true, nota: "El error que contamina la composta" }
        : { valor: `≤ ${pct(METAS.inorganicoComoOrganico)}`, unidad: "%", medido: false, nota: "Meta del plan, aún sin medir" }),
    },
    {
      titulo: "Tiempo por foto",
      ...(t.latencia_ms.mediana != null
        ? {
            valor: Math.round(t.latencia_ms.mediana).toString(),
            unidad: "ms",
            medido: true,
            nota: `Mediana medida en ${t.latencia_ms.equipo ?? "la laptop"}`,
          }
        : { valor: `≤ ${METAS.latenciaMs}`, unidad: "ms", medido: false, nota: "Meta del plan, en la laptop" }),
    },
  ];
}
