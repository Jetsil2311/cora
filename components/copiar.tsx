"use client";

import { useState } from "react";
import { cx } from "./ui";

/** Botón pequeño para copiar un texto (por ejemplo, un SHA-256). */
export function Copiar({ texto, etiqueta = "Copiar", className }: { texto: string; etiqueta?: string; className?: string }) {
  const [hecho, setHecho] = useState(false);
  return (
    <button
      type="button"
      className={cx("neu-btn rounded-full px-3 py-1 text-xs font-semibold", className)}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto);
          setHecho(true);
          setTimeout(() => setHecho(false), 1500);
        } catch {
          /* sin portapapeles */
        }
      }}
      aria-live="polite"
    >
      {hecho ? "Copiado" : etiqueta}
    </button>
  );
}
