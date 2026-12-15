import type { Metadata } from "next";
import { Calibrar } from "./calibrar";

export const metadata: Metadata = {
  title: "Calibrar «vacío»",
  robots: { index: false, follow: false },
};

/**
 * Página de calibración de la clase «vacío». No está en la navegación y solo
 * muestra la herramienta con la bandera: /calibrar?debug=1 (queda recordada en
 * este navegador; /calibrar?debug=0 la apaga). Funciona en producción para
 * poder abrirla desde el celular.
 */
export default function PaginaCalibrar() {
  return <Calibrar />;
}
