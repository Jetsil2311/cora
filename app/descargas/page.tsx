import type { Metadata } from "next";
import { Copiar } from "@/components/copiar";
import { Aviso, BotonDescarga, Chip, Encabezado, Etiqueta, Marca, Placa, cx } from "@/components/ui";
import { formatoBytes, kitEnCache } from "@/lib/kit";
import { VisorCodigo } from "./visor";

export const metadata: Metadata = {
  title: "Descargas",
  description: "Kit para ESP32: la misma red en TFLite int8, sketch de ejemplo, tamaños y hash SHA-256 de cada archivo.",
};

const PASOS = [
  "Instalar Arduino IDE 2 y el paquete de placas esp32 de Espressif (2.0.17).",
  "Instalar la biblioteca TensorFlowLite_ESP32 en la versión fija que indica el LEEME (1.0.0).",
  "Abrir el sketch, elegir la placa (ESP32-S3 con PSRAM o una ESP32-CAM) y revisar los pines de la cámara en config.h.",
  "Subir el programa y leer el resultado por el monitor serie a 115200 baudios.",
  "Cambiar alResultado() para encender un LED, mover un servo o lo que quieras construir.",
];

export default async function PaginaDescargas() {
  const { archivos, zipBytes, codigo, tarjeta } = await kitEnCache();
  const faltan = archivos.filter((a) => !a.existe);

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <Encabezado etiqueta="Descargas" titulo="El kit para ESP32">
          <p>
            El sitio no solo usa la red: la entrega empacada para que corra en tu propia placa. La misma red, cuantizada a 8
            bits, con un sketch de ejemplo listo para hacer algo con el resultado.
          </p>
        </Encabezado>
        <div className="flex flex-col items-start gap-3 sm:items-end">
          <span className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-1.5 text-sm font-semibold text-ink shadow-pressed">
            <Marca relleno="bg-warn" />
            Sin probar en placa
          </span>
          <BotonDescarga href="/descargas/kit-esp32.zip" download variante="primario" tamano="lg">
            Descargar todo · ZIP {formatoBytes(zipBytes)}
          </BotonDescarga>
        </div>
      </div>

      {faltan.length > 0 && (
        <Aviso titulo="Faltan archivos del modelo">
          {faltan.map((a) => a.ruta).join(" y ")} se generan con el cuaderno de exportación cuando el modelo esté entrenado. El
          ZIP incluye por ahora el sketch, la configuración y la documentación.
        </Aviso>
      )}

      <Placa aria-labelledby="t-archivos">
        <Etiqueta>Qué trae el kit</Etiqueta>
        <h2 id="t-archivos" className="mt-1 text-2xl font-semibold tracking-tight text-ink">
          Cada archivo con su tamaño y su SHA-256
        </h2>
        <ul className="mt-5 space-y-3.5 rounded-[1.75rem] bg-surface p-3.5 shadow-well sm:p-4">
          {archivos.map((a) => (
            <li
              key={a.ruta}
              className={cx(
                "grid gap-x-4 bg-surface shadow-raised-sm gap-y-2 rounded-[1.75rem] px-5 py-3.5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center",
              )}
            >
              <div className="min-w-0">
                <p className="font-mono text-sm font-semibold break-all text-ink">{a.ruta}</p>
                <p className="text-sm text-ink-soft">{a.que}</p>
                {a.existe && a.sha256 ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Chip className="max-w-full font-mono" title={a.sha256}>
                      <span className="mr-1.5 font-sans font-semibold text-ink">SHA-256</span>
                      <span className="truncate">
                        {a.sha256.slice(0, 16)}…{a.sha256.slice(-8)}
                      </span>
                    </Chip>
                    <Copiar texto={a.sha256} etiqueta="Copiar hash" />
                  </div>
                ) : (
                  <p className="mt-2 flex items-center gap-2 text-xs font-semibold text-ink">
                    <Marca relleno="bg-warn" />
                    Pendiente · lo genera el cuaderno de exportación
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 md:justify-end">
                <Chip className="font-mono tabular-nums">{a.existe ? formatoBytes(a.bytes) : "—"}</Chip>
                {a.existe && (
                  <BotonDescarga href={`/kit-esp32/${a.ruta}`} download={a.ruta.split("/").pop()} tamano="sm">
                    Bajar
                  </BotonDescarga>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Placa>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <Placa aria-labelledby="t-pasos">
          <Etiqueta>Cómo lo usa alguien más</Etiqueta>
          <h2 id="t-pasos" className="mt-1 text-2xl font-semibold tracking-tight text-ink">
            Cinco pasos
          </h2>
          <ol className="mt-5 space-y-3">
            {PASOS.map((p, i) => (
              <li key={p} className="flex gap-4 rounded-3xl bg-surface p-4 shadow-well">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface font-semibold text-ink shadow-raised-sm tabular-nums">
                  {i + 1}
                </span>
                <span className="text-sm text-ink">{p}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-ink-soft">
            Qué hace el sketch: captura un cuadro, lo recorta y lo reduce a 96×96, lo pasa a la red y entrega las tres
            probabilidades. La entrada es uint8 de 0 a 255 porque la normalización ya está dentro del modelo.
          </p>
        </Placa>

        <Placa aria-labelledby="t-codigo">
          <Etiqueta>El código a la vista</Etiqueta>
          <h2 id="t-codigo" className="mt-1 mb-4 text-2xl font-semibold tracking-tight text-ink">
            Sketch de ejemplo
          </h2>
          <VisorCodigo archivos={codigo} />
        </Placa>
      </div>

      {tarjeta && (
        <Placa aria-labelledby="t-tarjeta">
          <Etiqueta>Tarjeta del modelo</Etiqueta>
          <h2 id="t-tarjeta" className="mt-1 text-2xl font-semibold tracking-tight text-ink">
            tarjeta.json
          </h2>
          <pre className="neu-scroll mt-4 overflow-x-auto rounded-[1.75rem] bg-surface p-5 font-mono text-[0.8rem] leading-relaxed text-ink shadow-well">
            {tarjeta}
          </pre>
          <p className="mt-3 text-sm text-ink-soft">
            Los valores en null son datos que hay que medir en la placa real; en este plan son metas, no resultados.
          </p>
        </Placa>
      )}
    </div>
  );
}
