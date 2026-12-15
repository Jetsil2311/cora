/**
 * Datos de la página /anexos: rutas, tamaños y textos de cada archivo.
 * Los archivos viven en public/anexos/. Si agregas una captura o un plano,
 * cópialo allí (más su miniatura "-p.webp") y añádelo a la lista de este archivo.
 */

export const RAIZ = "/anexos";

/** Una imagen ampliable: miniatura para la página y archivo grande para el visor. */
export type Imagen = {
  src: string;
  /** Miniatura liviana para la cuadrícula. */
  mini: string;
  ancho: number;
  alto: number;
  titulo: string;
  alt: string;
};

function captura(nombre: string, titulo: string, alt: string, ancho: number, alto: number): Imagen {
  return {
    src: `${RAIZ}/capturas/${nombre}.webp`,
    mini: `${RAIZ}/capturas/${nombre}-p.webp`,
    ancho,
    alto,
    titulo,
    alt,
  };
}

export const VIDEO_GIRO = {
  src: `${RAIZ}/giro-placa.mp4`,
  poster: `${RAIZ}/giro-placa-poster.webp`,
  ancho: 1280,
  alto: 666,
  segundos: 18.7,
};

/** Cuadros clave del video: los dos extremos y el reposo. */
export const CUADROS = [
  captura("Video_cuadro_m35", "-35°", "Cuadro del video con la placa inclinada -35°", 1280, 666),
  captura("Video_cuadro_00", "0°", "Cuadro del video con la placa en reposo", 1280, 666),
  captura("Video_cuadro_p35", "+35°", "Cuadro del video con la placa inclinada +35°", 1280, 666),
];

/** Barrido de interferencias, copiado de Interferencias_barrido.csv (todas en 0 mm³). */
export const BARRIDO = [-35, -30, -25, -20, -15, -10, -5, 0, 5, 10, 15, 20, 25, 30, 35].map((angulo) => ({
  angulo,
  volumen: 0,
}));

export const TABLA_INTERFERENCIAS = captura(
  "Interferencias_tabla",
  "Revisión de interferencias",
  "Tabla de SolidWorks con el volumen de interferencia en cada ángulo, todos en 0.00 mm³",
  1400,
  800,
);

export const ENSAMBLE = [
  captura("Ensamble_Isometrico", "Isométrica", "Ensamble completo de Wi-Jean en vista isométrica", 1693, 899),
  captura("Ensamble_Trimetrico", "Trimétrica", "Ensamble completo en vista trimétrica", 1693, 899),
  captura("Ensamble_Frontal", "Frontal", "Ensamble en vista frontal con el mástil y la caja del Arduino", 1693, 899),
  captura("Ensamble_Lateral", "Lateral", "Ensamble en vista lateral", 1693, 899),
  captura("Ensamble_Superior", "Superior", "Vista superior: placa de cartón dentro del aro y las dos cajas a los lados", 1693, 899),
  captura("Ensamble_Piezas_sin_bote", "Piezas sin el bote", "Piezas impresas y placa sin el bote", 1693, 899),
];

export type Angulo = "m35" | "00" | "p35";
export type VistaGiro = "Iso" | "Lateral";

export const ANGULOS: { id: Angulo; nombre: string }[] = [
  { id: "m35", nombre: "-35°" },
  { id: "00", nombre: "0°" },
  { id: "p35", nombre: "+35°" },
];

export function imagenGiro(angulo: Angulo, vista: VistaGiro): Imagen {
  const a = ANGULOS.find((x) => x.id === angulo)!.nombre;
  const v = vista === "Iso" ? "isométrica" : "lateral";
  return captura(`Giro_${angulo}_${vista}`, `${a}, vista ${v}`, `Placa girada a ${a} en vista ${v}`, 1293, 795);
}

export const SOLIDWORKS = [
  captura(
    "Relaciones_posicion_tabla",
    "Relaciones de posición",
    "Lista de las 39 relaciones de posición del ensamble Ensamble_WiJean",
    1500,
    1436,
  ),
  captura(
    "Relaciones_posicion_ventana",
    "Ensamble en SolidWorks",
    "Ventana de SolidWorks con el ensamble y el árbol de relaciones de posición",
    1920,
    1032,
  ),
  captura(
    "Arbol_FeatureManager_segmento_servo_ventana",
    "Segmento del servo en SolidWorks",
    "Ventana de SolidWorks con la pieza WJ-segmento-servo-01 y su árbol de operaciones",
    1920,
    1032,
  ),
];

/** Las 12 piezas impresas en PLA. Cada una tiene 4 hojas de plano. */
export const PIEZAS = [
  { id: "WJ-segmento-servo-01", nombre: "Segmento del servo" },
  { id: "WJ-segmento-eje-02", nombre: "Segmento del eje" },
  { id: "WJ-segmento-plano-03", nombre: "Segmento plano" },
  { id: "WJ-colgador-arduino-04", nombre: "Colgador del Arduino" },
  { id: "WJ-caja-arduino-05", nombre: "Caja del Arduino" },
  { id: "WJ-tapa-arduino-06", nombre: "Tapa del Arduino" },
  { id: "WJ-portapilas-07", nombre: "Portapilas" },
  { id: "WJ-tapa-portapilas-08", nombre: "Tapa del portapilas" },
  { id: "WJ-mastil-09", nombre: "Mástil" },
  { id: "WJ-cuna-telefono-10", nombre: "Cuna del teléfono" },
  { id: "WJ-hub-cuerno-11", nombre: "Hub del cuerno" },
  { id: "WJ-hub-eje-12", nombre: "Hub del eje" },
] as const;

export const HOJAS = 4;

export function hojas(pieza: string, nombre: string): Imagen[] {
  return Array.from({ length: HOJAS }, (_, i) => ({
    src: `${RAIZ}/planos/${pieza}_H${i + 1}.png`,
    mini: `${RAIZ}/planos/${pieza}_H${i + 1}-p.webp`,
    ancho: 2338,
    alto: 1653,
    titulo: `${pieza}, hoja ${i + 1}`,
    alt: `Plano de ${nombre} (${pieza}), hoja ${i + 1} de ${HOJAS}, cotas en mm`,
  }));
}

/** Archivos nativos de SolidWorks dentro del ZIP (tamaños en bytes). */
export const NATIVOS = {
  ensamble: [
    { archivo: "Ensamble_WiJean.SLDASM", bytes: 241017, que: "Ensamble completo" },
    { archivo: "Bote.SLDPRT", bytes: 65512, que: "Bote de referencia" },
    { archivo: "Placa_Carton.SLDPRT", bytes: 59825, que: "Placa de cartón que gira" },
  ],
  piezas: {
    "WJ-caja-arduino-05": [119847, 344919],
    "WJ-colgador-arduino-04": [111645, 328772],
    "WJ-cuna-telefono-10": [100298, 334528],
    "WJ-hub-cuerno-11": [81747, 271352],
    "WJ-hub-eje-12": [68652, 272352],
    "WJ-mastil-09": [60522, 276377],
    "WJ-portapilas-07": [117348, 283714],
    "WJ-segmento-eje-02": [144873, 362826],
    "WJ-segmento-plano-03": [123006, 337294],
    "WJ-segmento-servo-01": [160542, 378606],
    "WJ-tapa-arduino-06": [50470, 255783],
    "WJ-tapa-portapilas-08": [46624, 247950],
  } as Record<string, [pieza: number, plano: number]>,
};

export const DESCARGAS = {
  modelo: { href: `${RAIZ}/WiJean_Modelo_SolidWorks.zip`, bytes: 4203275 },
  planos: { href: `${RAIZ}/WiJean_Planos_PNG.zip`, bytes: 966259 },
  csv: { href: `${RAIZ}/interferencias-barrido.csv`, bytes: 277 },
  video: { href: `${RAIZ}/giro-placa.mp4`, bytes: 258732 },
};

/** Tamaño legible (KB o MB). */
export function tamano(n: number): string {
  return n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`;
}
