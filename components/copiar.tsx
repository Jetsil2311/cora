"use client";

import { Check, Copy } from "@phosphor-icons/react/ssr";
import { useState } from "react";
import { cx } from "./ui";

/** Botón pequeño para copiar un texto (por ejemplo, un SHA-256 o el código). */
export function Copiar({ texto, etiqueta = "Copiar", className }: { texto: string; etiqueta?: string; className?: string }) {
  const [hecho, setHecho] = useState(false);
  return (
    <button
      type="button"
      className={cx(
        "boton h-7 gap-1.5 border border-line bg-surface px-2.5 text-xs font-medium text-ink-soft hover:border-line-strong hover:text-ink",
        hecho && "text-organic-ink",
        className,
      )}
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
      {hecho ? <Check size={14} weight="bold" aria-hidden="true" /> : <Copy size={14} weight="bold" aria-hidden="true" />}
      {hecho ? "Copiado" : etiqueta}
    </button>
  );
}
