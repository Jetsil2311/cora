import {
  ArrowRight,
  ArrowUpRight,
  Browser,
  Camera,
  ChartBar,
  CircleDashed,
  Cpu,
  DeviceMobileCamera,
  DownloadSimple,
  GearSix,
  Leaf,
  PresentationChart,
  Recycle,
} from "@phosphor-icons/react/ssr";
import type { Icon } from "@phosphor-icons/react";
import Link from "next/link";
import { TiraCifras } from "@/components/cifras-modelo";
import { RedAnimada } from "@/components/red-animada";
import { BotonEnlace, cx, Placa } from "@/components/ui";
import { RUTA_PRESENTACION, SITIO, TAMANO_ENTRADA } from "@/lib/sitio";
import { cifrasPrincipales, TARJETA } from "@/lib/tarjeta";

const CADENA: { titulo: string; texto: string; icono: Icon }[] = [
  { titulo: "Cámara", texto: "Un celular por Wi-Fi hace de webcam y mira la placa.", icono: DeviceMobileCamera },
  { titulo: "Red neuronal", texto: `Recorta ${TAMANO_ENTRADA}×${TAMANO_ENTRADA} px y decide en el navegador, en la GPU.`, icono: Browser },
  { titulo: "Arduino", texto: "Recibe una sola letra por USB: O, I, S o C.", icono: Cpu },
  { titulo: "Servo", texto: "Inclina la placa 35° hacia el compartimento y regresa.", icono: GearSix },
];

const CLASES: { nombre: string; texto: string; icono: Icon; tono: string }[] = [
  { nombre: "Orgánico", texto: "Restos de comida, cáscaras, hojas.", icono: Leaf, tono: "bg-organic/12 text-organic-ink" },
  {
    nombre: "Inorgánico",
    texto: "Plástico, metal, vidrio, empaques, papel y cartón limpios.",
    icono: Recycle,
    tono: "bg-inorganic/12 text-inorganic-ink",
  },
  { nombre: "Vacío", texto: "La placa sin objeto, aunque haya manos o sombras.", icono: CircleDashed, tono: "bg-sunken text-ink-soft" },
];

const SECCIONES: { href: string; titulo: string; texto: string; icono: Icon }[] = [
  { href: "/demo", titulo: "Demo en vivo", texto: "Cámara, decisión, servo e historial en una sola pantalla.", icono: Camera },
  { href: RUTA_PRESENTACION, titulo: "Presentación", texto: "Pantalla completa para el stand, con la red en vivo.", icono: PresentationChart },
  { href: "/modelo", titulo: "Modelo", texto: "Datos, entrenamiento, resultados y tiempo por foto.", icono: ChartBar },
  { href: "/descargas", titulo: "Descargas", texto: "La red para ESP32 y para el navegador, con su sketch.", icono: DownloadSimple },
];

export default function Inicio() {
  const cifras = cifrasPrincipales();
  const { arquitectura } = TARJETA;

  return (
    <div className="space-y-16 sm:space-y-24">
      {/* ── portada ── */}
      <section className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-14">
        <div className="min-w-0 motion-safe:animate-entrar">
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-ink-soft">
            <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
            Proyecto para {SITIO.evento}
          </p>
          <h1 className="mt-5 text-[2.6rem] leading-[1.04] font-semibold tracking-tight text-ink text-balance sm:text-6xl">
            El bote que decide dónde va cada residuo.
          </h1>
          <p className="mt-5 max-w-[52ch] text-lg text-ink-soft text-pretty">
            Una cámara mira el objeto, una red neuronal decide en el navegador si es orgánico o inorgánico y un servo
            inclina la placa hacia el compartimento correcto.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <BotonEnlace href="/demo" variante="primario" tamano="lg">
              Probar la demo
              <ArrowRight size={18} weight="bold" aria-hidden="true" />
            </BotonEnlace>
            <BotonEnlace href="/descargas" tamano="lg">
              <DownloadSimple size={18} weight="bold" aria-hidden="true" />
              Descargar la red
            </BotonEnlace>
          </div>
        </div>

        <Placa className="min-w-0 p-4 motion-safe:animate-entrar [animation-delay:120ms] sm:p-5" aria-label="Red neuronal, ilustración animada">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-1">
            <h2 className="text-sm font-semibold text-ink">Red neuronal</h2>
            <p className="font-mono text-xs text-ink-soft">
              {arquitectura.base} · α {arquitectura.alpha} · 3 salidas
            </p>
          </div>
          <div className="relative mt-3 h-60 sm:h-80">
            <RedAnimada className="absolute inset-0" />
          </div>
          <p className="mt-2 px-1 text-xs text-ink-faint">Ilustración con lecturas simuladas. La red real decide en la demo.</p>
        </Placa>
      </section>

      {/* ── cifras ── */}
      <section aria-labelledby="cifras">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="cifras" className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            El modelo, en tres números
          </h2>
          <Link href="/modelo" className="group inline-flex items-center gap-1 text-sm font-medium text-accent-ink hover:underline">
            Cómo se miden
            <ArrowUpRight size={14} weight="bold" className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
          </Link>
        </div>
        <TiraCifras cifras={cifras} className="mt-6" />
      </section>

      {/* ── cómo funciona ── */}
      <section aria-labelledby="como">
        <h2 id="como" className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          Cómo funciona
        </h2>
        <p className="mt-2 max-w-[60ch] text-ink-soft">Cuatro piezas en cadena. Todo el criterio vive en el navegador.</p>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0">
          {CADENA.map((p, i) => (
            <li key={p.titulo} className="relative min-w-0 lg:pr-8">
              {i < CADENA.length - 1 && (
                <span className="absolute top-6 right-4 left-16 hidden h-px bg-line-strong lg:block" aria-hidden="true" />
              )}
              <div className="flex gap-4 rounded-tarjeta border border-line bg-surface p-5 shadow-tarjeta lg:block lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
                <span className="relative grid size-12 shrink-0 place-items-center rounded-2xl border border-line bg-surface text-accent-ink shadow-boton">
                  <p.icono size={24} weight="duotone" aria-hidden="true" />
                  <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-ink text-[11px] font-semibold text-surface tabular-nums">
                    {i + 1}
                  </span>
                </span>
                <span className="block min-w-0 lg:mt-5">
                  <span className="block font-semibold text-ink">{p.titulo}</span>
                  <span className="mt-1 block text-sm text-ink-soft">{p.texto}</span>
                </span>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* ── clases y regla ── */}
      <section aria-labelledby="clases" className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Placa>
          <h2 id="clases" className="text-xl font-semibold tracking-tight text-ink">
            Tres clases, un objeto a la vez
          </h2>
          <ul className="mt-5 divide-y divide-line">
            {CLASES.map((c) => (
              <li key={c.nombre} className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0">
                <span className={cx("grid size-10 shrink-0 place-items-center rounded-xl", c.tono)}>
                  <c.icono size={20} weight="duotone" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">{c.nombre}</span>
                  <span className="block text-sm text-ink-soft">{c.texto}</span>
                </span>
              </li>
            ))}
          </ul>
        </Placa>

        <Placa className="flex flex-col">
          <h2 className="text-xl font-semibold tracking-tight text-ink">Ante la duda, inorgánico</h2>
          <p className="mt-2 text-sm text-ink-soft">
            Un plástico en la composta la arruina; un plátano en el inorgánico, no. Por eso orgánico exige seguridad alta.
          </p>
          <div className="mt-auto pt-6">
            <div className="flex justify-between text-xs text-ink-soft">
              <span>Seguridad de que es orgánico</span>
              <span className="font-mono">0.80</span>
            </div>
            <div className="relative mt-2 flex h-9 overflow-hidden rounded-xl text-xs font-semibold">
              <span className="flex w-[80%] items-center bg-inorganic/14 pl-3 text-inorganic-ink">Va a inorgánico</span>
              <span className="flex w-[20%] items-center justify-center bg-organic/18 text-organic-ink">Orgánico</span>
              <span className="absolute inset-y-0 left-[80%] w-0.5 bg-ink" aria-hidden="true" />
            </div>
            <div className="mt-1.5 flex justify-between font-mono text-[11px] text-ink-faint">
              <span>0</span>
              <span>1</span>
            </div>
          </div>
        </Placa>
      </section>

      {/* ── explorar ── */}
      <section aria-labelledby="explorar">
        <h2 id="explorar" className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          Explora el proyecto
        </h2>
        <ul className="mt-6 grid gap-3 md:grid-cols-2">
          {SECCIONES.map((s) => (
            <li key={s.href}>
              <Link
                href={s.href}
                className="group flex items-center gap-4 rounded-tarjeta border border-line bg-surface p-4 shadow-tarjeta transition-colors hover:border-line-strong sm:p-5"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent-ink">
                  <s.icono size={22} weight="duotone" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{s.titulo}</span>
                  <span className="block text-sm text-ink-soft">{s.texto}</span>
                </span>
                <ArrowRight
                  size={18}
                  weight="bold"
                  className="shrink-0 text-ink-faint transition-[color,transform] group-hover:translate-x-0.5 group-hover:text-accent-ink"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
