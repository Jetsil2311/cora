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
] as const;

export const RUTA_PRESENTACION = "/presentacion";
