/** Datos generales del sitio. Cambia aquí el nombre del evento o del equipo. */
export const SITIO = {
  nombre: "cora",
  evento: "Mecha-Fest",
  descripcion:
    "Bote clasificador de residuos con IA en el navegador: la cámara ve, la red decide y un servo inclina la placa.",
} as const;

/** Tamaño de entrada de la red (lado del recorte cuadrado, en píxeles). */
export const TAMANO_ENTRADA = 96;

/** Rutas públicas del modelo para el sitio (salida de exportar.ipynb). */
export const RUTA_MODELO = "/model/model.json";
export const RUTA_TARJETA_MODELO = "/model/tarjeta.json";

export const RUTAS = [
  { href: "/", texto: "Inicio" },
  { href: "/demo", texto: "Demo" },
  { href: "/modelo", texto: "Modelo" },
  { href: "/descargas", texto: "Descargas" },
  { href: "/capturar", texto: "Capturar" },
] as const;
