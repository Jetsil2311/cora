/** Orden canónico de las clases en todo el sitio. */
export const CLASES = ["organico", "inorganico", "vacio"] as const;
export type Clase = (typeof CLASES)[number];

/** Probabilidades en orden canónico: [orgánico, inorgánico, vacío]. */
export type Probabilidades = readonly [number, number, number];

export const NOMBRE: Record<Clase, string> = {
  organico: "orgánico",
  inorganico: "inorgánico",
  vacio: "vacío",
};

export const NOMBRE_MAYUS: Record<Clase, string> = {
  organico: "ORGÁNICO",
  inorganico: "INORGÁNICO",
  vacio: "VACÍO",
};

/**
 * Relleno plano que identifica cada clase en barras y marcadores. «Vacío» es la
 * ausencia de objeto: va en neutro, como el «otros» de una gráfica. Todo relleno
 * lleva siempre su etiqueta escrita al lado: el color nunca va solo.
 */
export const RELLENO: Record<Clase, string> = {
  organico: "bg-organic",
  inorganico: "bg-inorganic",
  vacio: "bg-ink-soft",
};

export function indice(clase: Clase): number {
  return CLASES.indexOf(clase);
}

export function argmax(p: Probabilidades): Clase {
  let mejor = 0;
  for (let i = 1; i < p.length; i++) if (p[i] > p[mejor]) mejor = i;
  return CLASES[mejor];
}

/** Normaliza un nombre de etiqueta («Orgánico», "organic", "Vacio") a una clase canónica. */
export function claseDesdeEtiqueta(etiqueta: string): Clase | null {
  const t = etiqueta
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();
  if (t.startsWith("inorg") || t.startsWith("recicl") || t === "r") return "inorganico";
  if (t.startsWith("org") || t === "o") return "organico";
  if (t.startsWith("vac") || t.startsWith("empty") || t.startsWith("fondo")) return "vacio";
  return null;
}

export function formatoPct(x: number, decimales = 0): string {
  return `${(x * 100).toFixed(decimales)} %`;
}
