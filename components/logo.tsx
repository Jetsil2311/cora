import { cx } from "./ui";

/**
 * Marca de Wi-Jean: un cuadro coral con la placa inclinada y el objeto que cae.
 * Forma geométrica simple, sin ilustración.
 */
export function MarcaWiJean({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cx("size-8 shrink-0", className)} aria-hidden="true">
      <rect width="32" height="32" rx="9" className="fill-accent-strong" />
      <rect x="7" y="16.5" width="18" height="3" rx="1.5" transform="rotate(-18 16 18)" className="fill-blanco" />
      <circle cx="21.5" cy="10.5" r="3" className="fill-blanco" />
      <rect x="15" y="20" width="2" height="6" rx="1" className="fill-blanco/70" />
    </svg>
  );
}

/** Marca + nombre. */
export function Logotipo({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2.5", className)}>
      <MarcaWiJean />
      <span className="text-lg font-semibold tracking-tight text-ink">Wi-Jean</span>
    </span>
  );
}
