import type { Metadata } from "next";
import { Capturar } from "./capturar";

export const metadata: Metadata = {
  title: "Capturar",
  description: "Toma fotos recortadas de la placa con su etiqueta y bájalas en un ZIP para entrenar la red.",
};

export default function PaginaCapturar() {
  return <Capturar />;
}
