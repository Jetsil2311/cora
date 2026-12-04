import type { Metadata, Viewport } from "next";
import { Presentacion } from "./presentacion";

export const metadata: Metadata = {
  title: "Presentación",
  description: "Pantalla para el stand: cámara en vivo, probabilidad por clase, red neuronal y la luz de decisión del servo.",
};

export const viewport: Viewport = {
  themeColor: "#0d0f12",
};

export default function PaginaPresentacion() {
  return <Presentacion />;
}
