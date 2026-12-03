import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Navegacion } from "@/components/navegacion";
import { SITIO } from "@/lib/sitio";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "cora · bote clasificador con IA",
    template: "%s · cora",
  },
  description: SITIO.descripcion,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-MX" className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a
          href="#contenido"
          className="neu-btn sr-only rounded-full px-4 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
        >
          Saltar al contenido
        </a>
        <div className="sticky top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-4">
          <header className="mx-auto bg-surface shadow-raised flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-[1.75rem] p-2 pl-5 sm:flex-nowrap sm:rounded-full sm:pl-6">
            <Link href="/" className="rounded-full text-2xl font-semibold tracking-tight text-ink" aria-label="cora, inicio">
              cora
            </Link>
            <Navegacion />
          </header>
        </div>
        <main id="contenido" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
          {children}
        </main>
        <footer className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6">
          <div className="flex flex-col gap-1 rounded-3xl bg-surface shadow-well px-5 py-4 text-sm text-ink-soft sm:flex-row sm:items-center sm:justify-between">
            <p>
              <span className="font-semibold text-ink">cora</span> · proyecto para {SITIO.evento}
            </p>
            <p>La red corre en tu navegador: las fotos de la cámara no se suben a ningún servidor.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
