import { Browser, Code, Cpu, DownloadSimple, FileText, ListNumbers } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import { Copiar } from "@/components/copiar";
import { Aviso, BotonDescarga, CabeceraTarjeta, Placa, cx } from "@/components/ui";
import { formatoBytes, kitEnCache } from "@/lib/kit";
import { TAMANO_ENTRADA } from "@/lib/sitio";
import { VisorCodigo } from "./visor";

export const metadata: Metadata = {
  title: "Descargas",
  description: "La red de Wi-Jean para ESP32 (TFLite int8) y para el navegador (TF.js), con sketch de ejemplo, tamaños y SHA-256.",
};

const PASOS = [
  "Instala Arduino IDE 2 y el paquete de placas esp32 de Espressif (2.0.17).",
  "Instala la biblioteca TensorFlowLite_ESP32 en la versión que indica el LEEME (1.0.0).",
  "Abre el sketch, elige la placa (ESP32-S3 con PSRAM o ESP32-CAM) y revisa los pines de la cámara en config.h.",
  "Sube el programa y lee el resultado en el monitor serie a 115200 baudios.",
  "Cambia alResultado() para encender un LED, mover un servo o lo que quieras construir.",
];

const ICONO = { size: 18, weight: "bold" } as const;

type Fila = { ruta: string; que: string; existe: boolean; bytes: number; sha256: string | null; href: string };

function TablaArchivos({ filas, etiqueta }: { filas: Fila[]; etiqueta: string }) {
  return (
    <ul className="mt-5 divide-y divide-line border-y border-line" aria-label={etiqueta}>
      {filas.map((a) => (
        <li key={a.ruta} className="grid gap-x-6 gap-y-2 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <div className="min-w-0">
            <p className="font-mono text-sm font-medium break-all text-ink">{a.ruta}</p>
            <p className="mt-0.5 text-sm text-ink-soft">{a.que}</p>
            {a.existe && a.sha256 ? (
              <div className="mt-2 flex min-w-0 flex-wrap items-center gap-2">
                <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-sunken px-2.5 py-1 font-mono text-xs text-ink-soft" title={a.sha256}>
                  <span className="font-sans font-semibold text-ink">SHA-256</span>
                  <span className="truncate">
                    {a.sha256.slice(0, 12)}…{a.sha256.slice(-6)}
                  </span>
                </span>
                <Copiar texto={a.sha256} etiqueta="Copiar hash" />
              </div>
            ) : (
              <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-warn/14 px-2.5 py-1 text-xs font-medium text-warn-ink">
                Pendiente: lo genera el cuaderno de exportación
              </p>
            )}
          </div>
          <div className="flex items-center gap-3 md:justify-end">
            <span className="font-mono text-sm text-ink-soft tabular-nums">{a.existe ? formatoBytes(a.bytes) : "--"}</span>
            {a.existe && (
              <BotonDescarga href={a.href} download={a.ruta.split("/").pop()} tamano="sm" aria-label={`Descargar ${a.ruta}`}>
                <DownloadSimple size={16} weight="bold" aria-hidden="true" />
                Descargar
              </BotonDescarga>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function PaginaDescargas() {
  const { archivos, web, zipBytes, codigo, tarjeta } = await kitEnCache();
  const faltan = archivos.filter((a) => !a.existe);

  return (
    <div className="space-y-8 sm:space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-6 motion-safe:animate-entrar">
        <div className="min-w-0 max-w-3xl">
          <h1 className="text-3xl leading-[1.1] font-semibold tracking-tight text-ink sm:text-4xl">Descargas</h1>
          <p className="mt-3 max-w-[62ch] text-base text-ink-soft sm:text-lg">
            La misma red que decide en la demo, lista para tu propia placa o tu propia página.
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <BotonDescarga href="/descargas/kit-esp32.zip" download variante="primario" tamano="lg">
            <DownloadSimple size={18} weight="bold" aria-hidden="true" />
            Kit para ESP32 · ZIP {formatoBytes(zipBytes)}
          </BotonDescarga>
          <p className="inline-flex items-center gap-2 text-xs text-ink-soft">
            <span className="size-1.5 rounded-full bg-warn" aria-hidden="true" />
            Aún sin probar en una placa real
          </p>
        </div>
      </header>

      {faltan.length > 0 && (
        <Aviso titulo="Faltan archivos del modelo">
          {faltan.map((a) => a.ruta).join(" y ")} se generan al exportar el modelo entrenado. Mientras, el ZIP trae el sketch, la
          configuración y la documentación.
        </Aviso>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        <Placa className="lg:col-span-7" aria-labelledby="t-kit">
          <CabeceraTarjeta
            id="t-kit"
            icono={<Cpu {...ICONO} />}
            titulo="Kit para ESP32"
            detalle="La red cuantizada a 8 bits y un sketch de ejemplo"
          />
          <TablaArchivos
            etiqueta="Archivos del kit para ESP32"
            filas={archivos.map((a) => ({ ...a, href: `/kit-esp32/${a.ruta}` }))}
          />
        </Placa>

        <div className="flex min-w-0 flex-col gap-5 lg:col-span-5">
          <Placa aria-labelledby="t-web">
            <CabeceraTarjeta id="t-web" icono={<Browser {...ICONO} />} titulo="Red para el navegador" detalle="TF.js graph model, la que usa la demo" />
            <TablaArchivos etiqueta="Archivos de la red para el navegador" filas={web.map((a) => ({ ...a, href: `/model/${a.ruta}` }))} />
            <p className="mt-4 text-sm text-ink-soft">
              Entrada de {TAMANO_ENTRADA}×{TAMANO_ENTRADA}×3 con píxeles de 0 a 255; la normalización va dentro del modelo.
            </p>
          </Placa>

          <Placa aria-labelledby="t-pasos">
            <CabeceraTarjeta id="t-pasos" icono={<ListNumbers {...ICONO} />} titulo="Cómo usar el kit" />
            <ol className="mt-5 space-y-3">
              {PASOS.map((p, i) => (
                <li key={p} className="flex gap-3 text-sm">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-sunken font-mono text-xs text-ink-soft">
                    {i + 1}
                  </span>
                  <span className="pt-0.5 text-ink">{p}</span>
                </li>
              ))}
            </ol>
          </Placa>
        </div>

        <Placa className="lg:col-span-12" aria-labelledby="t-codigo">
          <CabeceraTarjeta
            id="t-codigo"
            icono={<Code {...ICONO} />}
            titulo="Sketch de ejemplo"
            detalle={`Captura un cuadro, lo reduce a ${TAMANO_ENTRADA}×${TAMANO_ENTRADA}, lo pasa a la red y entrega las tres probabilidades.`}
            className="mb-5"
          />
          <VisorCodigo archivos={codigo} />
        </Placa>

        {tarjeta && (
          <Placa className="lg:col-span-12" aria-labelledby="t-tarjeta">
            <CabeceraTarjeta
              id="t-tarjeta"
              icono={<FileText {...ICONO} />}
              titulo="Tarjeta del modelo"
              detalle="tarjeta.json: entrada, versión y resultados. Los null son datos por medir."
            >
              <Copiar texto={tarjeta} etiqueta="Copiar JSON" />
            </CabeceraTarjeta>
            <pre
              className={cx("desplazable mt-5 max-h-96 overflow-auto rounded-xl border border-line bg-sunken p-5 font-mono text-[0.8rem] leading-relaxed text-ink")}
              tabIndex={0}
              aria-label="Contenido de tarjeta.json"
            >
              {tarjeta}
            </pre>
          </Placa>
        )}
      </div>
    </div>
  );
}
