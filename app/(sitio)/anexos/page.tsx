import { CheckCircle, Cube, DownloadSimple, FilmStrip, Files, Ruler, TreeStructure } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import { BotonDescarga, CabeceraTarjeta, Placa, Pozo, cx } from "@/components/ui";
import {
  BARRIDO,
  CUADROS,
  DESCARGAS,
  ENSAMBLE,
  NATIVOS,
  PIEZAS,
  SOLIDWORKS,
  TABLA_INTERFERENCIAS,
  VIDEO_GIRO,
  tamano,
} from "@/lib/anexos";
import { Ampliable, ComparadorGiro, SelectorPlanos, Visor } from "./visor";

export const metadata: Metadata = {
  title: "Anexos",
  description:
    "Video del giro de la placa, revisión de interferencias, vistas del ensamble, planos de las 12 piezas y el modelo de SolidWorks para descargar.",
};

const ICONO = { size: 18, weight: "bold" } as const;

/** Título de sección: sin rótulo encima, solo el título y una línea de contexto. */
function Seccion({ id, titulo, texto, children, className }: { id: string; titulo: string; texto?: string; children: React.ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={cx("scroll-mt-24", className)}>
      <h2 id={id} className="text-xl font-semibold tracking-tight text-balance text-ink sm:text-2xl">
        {titulo}
      </h2>
      {texto && <p className="mt-1.5 max-w-[65ch] text-ink-soft">{texto}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default function PaginaAnexos() {
  const [isometrica, trimetrica, frontal, ...resto] = ENSAMBLE;

  return (
    <Visor>
      <div className="space-y-14 sm:space-y-16">
        <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-6 motion-safe:animate-entrar">
          <div className="min-w-0 max-w-3xl">
            <h1 className="text-3xl leading-[1.1] font-semibold tracking-tight text-balance text-ink sm:text-4xl">Anexos</h1>
            <p className="mt-3 max-w-[60ch] text-base text-ink-soft sm:text-lg">
              El diseño mecánico de Wi-Jean: cómo gira la placa, qué no choca, cada pieza acotada y los archivos originales.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <BotonDescarga href={DESCARGAS.planos.href} download tamano="lg">
              <Ruler {...ICONO} aria-hidden="true" />
              Planos PNG
            </BotonDescarga>
            <BotonDescarga href={DESCARGAS.modelo.href} download variante="primario" tamano="lg">
              <DownloadSimple {...ICONO} aria-hidden="true" />
              Modelo SolidWorks · {tamano(DESCARGAS.modelo.bytes)}
            </BotonDescarga>
          </div>
        </header>

        {/* Video y cuadros clave */}
        <div className="grid gap-5 lg:grid-cols-12">
          <Placa className="lg:col-span-8" aria-labelledby="t-video">
            <CabeceraTarjeta
              id="t-video"
              icono={<FilmStrip {...ICONO} />}
              titulo="Giro de la placa con el servo"
              detalle={`Simulación en SolidWorks de -35° a +35°, ${VIDEO_GIRO.segundos.toFixed(0)} s sin audio`}
            >
              <BotonDescarga href={DESCARGAS.video.href} download tamano="sm" variante="fantasma">
                <DownloadSimple size={16} weight="bold" aria-hidden="true" />
                MP4
              </BotonDescarga>
            </CabeceraTarjeta>
            <Pozo className="mt-5 overflow-hidden">
              <video
                src={VIDEO_GIRO.src}
                poster={VIDEO_GIRO.poster}
                width={VIDEO_GIRO.ancho}
                height={VIDEO_GIRO.alto}
                controls
                loop
                muted
                playsInline
                preload="metadata"
                aria-describedby="d-video"
                className="block h-auto w-full"
              />
            </Pozo>
            <p id="d-video" className="mt-3 text-sm text-ink-soft">
              La placa de cartón se inclina hacia un lado para lo orgánico y hacia el otro para lo inorgánico; en reposo queda plana.
            </p>
          </Placa>

          <div className="flex min-w-0 flex-col gap-4 lg:col-span-4">
            <h2 className="text-base font-semibold tracking-tight text-ink">Cuadros clave</h2>
            <div className="grid grid-cols-3 gap-3 lg:grid-cols-1 lg:gap-4">
              {CUADROS.map((c, i) => (
                <Ampliable
                  key={c.src}
                  grupo={CUADROS}
                  indice={i}
                  claseImagen="aspect-[1280/666]"
                  pie={<span className="font-mono text-ink tabular-nums">{c.titulo}</span>}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Interferencias */}
        <Seccion
          id="t-interf"
          titulo="Sin interferencias en todo el recorrido"
          texto="Se midió el volumen de choque entre piezas cada 5° del giro. En los 15 ángulos el resultado fue 0.00 mm³."
        >
          <Placa>
            <ol className="grid grid-cols-5 gap-2 sm:grid-cols-[repeat(15,minmax(0,1fr))]" aria-label="Volumen de interferencia por ángulo">
              {BARRIDO.map((b) => (
                <li
                  key={b.angulo}
                  className={cx(
                    "flex flex-col items-center gap-1 rounded-xl px-1 py-3 text-center ring-1 ring-inset",
                    b.angulo === 0 ? "bg-accent/10 ring-accent/30" : "bg-sunken ring-line",
                  )}
                >
                  <span className="font-mono text-sm font-medium text-ink tabular-nums">
                    {b.angulo > 0 ? "+" : ""}
                    {b.angulo}°
                  </span>
                  <CheckCircle size={18} weight="fill" className="text-organic" aria-hidden="true" />
                  <span className="font-mono text-[11px] text-ink-soft tabular-nums">
                    {b.volumen.toFixed(2)}
                    <span className="sr-only"> milímetros cúbicos</span>
                  </span>
                </li>
              ))}
            </ol>
            <div className="mt-6 grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] md:items-center">
              <Ampliable grupo={[TABLA_INTERFERENCIAS]} claseImagen="aspect-[1400/800]" className="md:order-2" />
              <div className="space-y-3 md:order-1">
                <p className="text-sm text-ink-soft">
                  La tabla de SolidWorks y el archivo CSV traen el mismo barrido: ángulo pedido, ángulo medido, volumen en mm³ y pares de piezas
                  que chocan (ninguno).
                </p>
                <BotonDescarga href={DESCARGAS.csv.href} download tamano="sm">
                  <DownloadSimple size={16} weight="bold" aria-hidden="true" />
                  Barrido en CSV
                </BotonDescarga>
              </div>
            </div>
          </Placa>
        </Seccion>

        {/* Vistas del ensamble: mosaico con la isométrica grande */}
        <Seccion id="t-ensamble" titulo="Vistas del ensamble" texto="Bote, aro de tres segmentos, placa de cartón, caja del Arduino, portapilas y mástil con la cuna del teléfono.">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
            <Ampliable
              grupo={ENSAMBLE}
              indice={0}
              prioridad
              className="col-span-2 md:row-span-2"
              claseImagen="aspect-[1693/899] md:aspect-auto md:h-full"
              pie={isometrica.titulo}
            />
            <Ampliable grupo={ENSAMBLE} indice={1} claseImagen="aspect-[1693/899]" pie={trimetrica.titulo} />
            <Ampliable grupo={ENSAMBLE} indice={2} claseImagen="aspect-[1693/899]" pie={frontal.titulo} />
            {resto.map((img, k) => (
              <Ampliable
                key={img.src}
                grupo={ENSAMBLE}
                indice={k + 3}
                className={k === resto.length - 1 ? "col-span-2 md:col-span-1" : undefined}
                claseImagen={k === resto.length - 1 ? "aspect-[2/1] md:aspect-[1693/899]" : "aspect-[1693/899]"}
                pie={img.titulo}
              />
            ))}
          </div>
        </Seccion>

        {/* Giro en tres posiciones */}
        <Seccion id="t-giro" titulo="La placa en tres posiciones" texto="Los dos extremos y el reposo, para comparar el espacio libre dentro del aro.">
          <Placa>
            <ComparadorGiro />
          </Placa>
        </Seccion>

        {/* Planos */}
        <Seccion
          id="t-planos"
          titulo="Planos de las 12 piezas"
          texto="Cada pieza impresa tiene cuatro hojas con sus vistas acotadas."
        >
          <Placa>
            <SelectorPlanos />
          </Placa>
        </Seccion>

        {/* SolidWorks */}
        <Seccion id="t-sw" titulo="Dentro de SolidWorks" texto="El ensamble se sostiene con 39 relaciones de posición entre sus piezas.">
          <div className="grid gap-4 md:grid-cols-5">
            <Ampliable
              grupo={SOLIDWORKS}
              indice={0}
              className="md:col-span-2"
              claseImagen="aspect-[1500/1436] object-top"
              pie={SOLIDWORKS[0].titulo}
            />
            <div className="grid min-w-0 gap-4 md:col-span-3">
              <Ampliable grupo={SOLIDWORKS} indice={1} claseImagen="aspect-[1920/1032]" pie={SOLIDWORKS[1].titulo} />
              <Ampliable grupo={SOLIDWORKS} indice={2} claseImagen="aspect-[1920/1032]" pie={SOLIDWORKS[2].titulo} />
            </div>
          </div>
        </Seccion>

        {/* Archivos nativos */}
        <Placa aria-labelledby="t-nativos">
          <CabeceraTarjeta
            id="t-nativos"
            icono={<Files {...ICONO} />}
            titulo="Archivos nativos"
            detalle={`${3 + PIEZAS.length * 2} archivos de SolidWorks en un ZIP de ${tamano(DESCARGAS.modelo.bytes)}`}
          >
            <BotonDescarga href={DESCARGAS.modelo.href} download tamano="sm">
              <DownloadSimple size={16} weight="bold" aria-hidden="true" />
              Descargar ZIP
            </BotonDescarga>
          </CabeceraTarjeta>

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
                <TreeStructure size={16} weight="bold" aria-hidden="true" className="text-ink-soft" />
                Ensamble
              </h3>
              <ul className="mt-3 space-y-2">
                {NATIVOS.ensamble.map((a) => (
                  <li key={a.archivo} className="rounded-xl bg-sunken px-4 py-3">
                    <p className="font-mono text-sm break-all text-ink">{a.archivo}</p>
                    <p className="mt-0.5 flex justify-between gap-3 text-xs text-ink-soft">
                      <span>{a.que}</span>
                      <span className="font-mono tabular-nums">{tamano(a.bytes)}</span>
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="min-w-0">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Cube size={16} weight="bold" aria-hidden="true" className="text-ink-soft" />
                Piezas, cada una con su pieza (.SLDPRT) y su plano (.SLDDRW)
              </h3>
              <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
                {PIEZAS.map((p) => {
                  const [pieza, plano] = NATIVOS.piezas[p.id];
                  return (
                    <li key={p.id} className="flex items-baseline justify-between gap-3 border-b border-line py-2.5">
                      <span className="min-w-0">
                        <span className="block truncate font-mono text-sm text-ink">{p.id}</span>
                        <span className="block text-xs text-ink-soft">{p.nombre}</span>
                      </span>
                      <span className="shrink-0 font-mono text-xs text-ink-soft tabular-nums">
                        {tamano(pieza)} + {tamano(plano)}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-4 text-sm text-ink-soft">Se abren con SolidWorks. Para imprimir, exporta cada pieza a STL desde su .SLDPRT.</p>
            </div>
          </div>
        </Placa>
      </div>
    </Visor>
  );
}
