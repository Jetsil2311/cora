import type { Metadata } from "next";
import { Demo } from "./demo";

export const metadata: Metadata = {
  title: "Demo en vivo",
  description: "Cámara, resultado en vivo, probabilidad por clase, ciclo de decisión, Arduino y servo, umbral e historial.",
};

export default function PaginaDemo() {
  return <Demo />;
}
