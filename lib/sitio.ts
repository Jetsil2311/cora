/** Datos generales del sitio. Cambia aquí el nombre del proyecto o del evento. */
export const SITIO = {
  nombre: "Wi-Jean",
  evento: "Mecha-Fest",
  lema: "Clasificador de residuos con IA",
  descripcion:
    "Wi-Jean es un bote que separa la basura con una red neuronal: la cámara ve el objeto, el navegador decide y un servo inclina la placa.",
} as const;

/** Tamaño de entrada de la red (lado del recorte cuadrado, en píxeles). */
export const TAMANO_ENTRADA = 96;

/** Rutas públicas del modelo para el sitio (salida de exportar.ipynb). */
export const RUTA_MODELO = "/model/model.json";
export const RUTA_TARJETA_MODELO = "/model/tarjeta.json";

/** Navegación principal. /presentacion va aparte, como botón. */
export const RUTAS = [
  { href: "/", texto: "Inicio" },
  { href: "/demo", texto: "Demo en vivo" },
  { href: "/modelo", texto: "Modelo" },
  { href: "/descargas", texto: "Descargas" },
  { href: "/capturar", texto: "Capturar fotos" },
  { href: "/anexos", texto: "Anexos" },
] as const;

export const RUTA_PRESENTACION = "/presentacion";

/**
 * Video de demostración del bote (animación de SolidWorks), servido desde public/videos/.
 * Es el único lugar con su ruta: cámbiala aquí si el archivo se mueve o se renombra.
 * ancho/alto son los del MP4 y reservan el espacio antes de que cargue.
 */
export const VIDEO_DEMO = {
  src: "/videos/demo-bote.mp4",
  poster: "/videos/demo-bote-poster.jpg",
  ancho: 1920,
  alto: 608,
} as const;
