import type { Metadata } from "next";
import { Demo } from "./demo";

export const metadata: Metadata = {
  title: "Demo",
  description: "Cámara, decisión en vivo, barras de confianza, conexión al Arduino, umbral y modo simulador.",
};

export default function PaginaDemo() {
  return <Demo />;
}
