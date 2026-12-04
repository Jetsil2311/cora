"use client";

import { useEffect, useRef, useState } from "react";
import { Aviso, Barra, Boton, Chip, Etiqueta, Marca, Placa, Pozo } from "@/components/ui";
import { NOMBRE } from "@/lib/clases";
import { CLASES, cargarModelo, predecir } from "@/lib/modelo";

const IMAGEN = "/dev/prueba_96.png";
const LADO = 96;
const REPETICIONES = 20;
const TOLERANCIA = 0.03;
const META_MS = 100;

/**
 * Probabilidades que dio Colab para ESTA MISMA imagen, en el orden de CLASES:
 * [organico, inorganico, vacio]. Vacío = todavía no hay referencia.
 * Ejemplo: [0.0123, 0.9811, 0.0066]
 */
const REFERENCIA_COLAB: readonly number[] = [0.9938601, 0.006139369, 0.0000004389687];

type Pixeles = { min: number; max: number; transparentes: number };

type Resultado = {
  backend: string;
  probs: number[];
  primeraMs: number;
  tiempos: number[];
  medianaMs: number;
  pixeles: Pixeles;
  /** Tensores vivos antes y después de las 1 + REPETICIONES predicciones: iguales = sin fugas. */
  tensores: { antes: number; despues: number };
  /** Solo si falla la paridad: la misma imagen con R y B intercambiados. */
  probsBGR: number[] | null;
};

type Estado =
  | { fase: "cargando"; progreso: number; etapa: string }
  | { fase: "listo"; r: Resultado }
  | { fase: "error"; mensaje: string };

const INICIAL: Estado = { fase: "cargando", progreso: 0, etapa: "Preparando" };

const PERMUTACIONES = [
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
] as const;

function mediana(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function diferencias(probs: readonly number[], ref: readonly number[]): number[] {
  return ref.map((v, i) => Math.abs((probs[i] ?? Number.NaN) - v));
}

function pasa(difs: number[]): boolean {
  return difs.length === CLASES.length && difs.every((d) => d <= TOLERANCIA);
}

/** Orden en que Colab parece reportar las clases, si solo coincide reordenándolas. */
function ordenQueCoincide(probs: readonly number[], ref: readonly number[]): string[] | null {
  for (const p of PERMUTACIONES) {
    if (pasa(diferencias(p.map((i) => probs[i]), ref))) return p.map((i) => CLASES[i]);
  }
  return null;
}

function estadisticas(d: ImageData): Pixeles {
  let min = 255;
  let max = 0;
  let transparentes = 0;
  for (let i = 0; i < d.data.length; i += 4) {
    for (let k = 0; k < 3; k++) {
      const v = d.data[i + k];
      if (v < min) min = v;
      if (v > max) max = v;
    }
    if (d.data[i + 3] < 255) transparentes++;
  }
  return { min, max, transparentes };
}

function intercambiarRB(d: ImageData): ImageData {
  const copia = new ImageData(new Uint8ClampedArray(d.data), d.width, d.height);
  for (let i = 0; i < copia.data.length; i += 4) {
    const r = copia.data[i];
    copia.data[i] = copia.data[i + 2];
    copia.data[i + 2] = r;
  }
  return copia;
}

async function correrPrueba(canvas: HTMLCanvasElement, sigue: () => boolean, reportar: (e: Estado) => void) {
  try {
    const c = await cargarModelo((progreso, etapa) => {
      if (sigue()) reportar({ fase: "cargando", progreso, etapa });
    });
    if (!sigue()) return;
    reportar({ fase: "cargando", progreso: 1, etapa: "Leyendo la imagen de prueba" });

    const resp = await fetch(IMAGEN, { cache: "no-store" });
    if (!resp.ok) {
      throw new Error(
        resp.status === 404
          ? `No existe public${IMAGEN}. Copia ahí la misma imagen de 96×96 que usaste en Colab.`
          : `El servidor respondió ${resp.status} al pedir ${IMAGEN}.`,
      );
    }
    // Sin gestión de color ni alfa premultiplicado: los mismos bytes que lee PIL en Colab.
    const bmp = await createImageBitmap(await resp.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
    if (bmp.width !== LADO || bmp.height !== LADO) {
      const { width, height } = bmp;
      bmp.close();
      throw new Error(`La imagen mide ${width}×${height}; debe medir ${LADO}×${LADO}. Aquí no se redimensiona a propósito.`);
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("El navegador no dio un contexto 2D para el canvas.");
    ctx.clearRect(0, 0, LADO, LADO);
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    const datos = ctx.getImageData(0, 0, LADO, LADO);
    if (!sigue()) return;

    reportar({ fase: "cargando", progreso: 1, etapa: `Prediciendo (1 + ${REPETICIONES} veces)` });
    const tf = await import("@tensorflow/tfjs-core"); // ya cargado por cargarModelo: solo para contar tensores
    const antes = tf.memory().numTensors;
    const primera = await predecir(canvas);
    const tiempos: number[] = [];
    for (let i = 0; i < REPETICIONES; i++) {
      if (!sigue()) return;
      tiempos.push((await predecir(canvas)).ms);
    }
    const despues = tf.memory().numTensors;

    let probsBGR: number[] | null = null;
    if (REFERENCIA_COLAB.length === CLASES.length && !pasa(diferencias(primera.probs, REFERENCIA_COLAB))) {
      probsBGR = (await predecir(intercambiarRB(datos))).probs;
    }
    if (!sigue()) return;

    const r: Resultado = {
      backend: c.backend,
      probs: primera.probs,
      primeraMs: primera.ms,
      tiempos,
      medianaMs: mediana(tiempos),
      pixeles: estadisticas(datos),
      tensores: { antes, despues },
      probsBGR,
    };
    console.info("[dev/probar]", JSON.stringify(r));
    reportar({ fase: "listo", r });
  } catch (e) {
    if (sigue()) reportar({ fase: "error", mensaje: (e as Error).message });
  }
}

const f4 = (x: number) => (Number.isFinite(x) ? x.toFixed(4) : "—");

export function Probar() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [estado, setEstado] = useState<Estado>(INICIAL);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let vivo = true;
    void correrPrueba(canvas, () => vivo, setEstado);
    return () => {
      vivo = false;
    };
  }, [intento]);

  const repetir = () => {
    setEstado(INICIAL);
    setIntento((i) => i + 1);
  };

  const r = estado.fase === "listo" ? estado.r : null;
  const hayReferencia = REFERENCIA_COLAB.length === CLASES.length;
  const referenciaMal = REFERENCIA_COLAB.length > 0 && !hayReferencia;
  const difs = r && hayReferencia ? diferencias(r.probs, REFERENCIA_COLAB) : null;
  const veredicto = difs ? (pasa(difs) ? "PASS" : "FAIL") : null;
  const ganadora = r ? r.probs.indexOf(Math.max(...r.probs)) : -1;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Etiqueta>Solo desarrollo · no está en la navegación</Etiqueta>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Paridad sitio ↔ Colab</h1>
          <p className="mt-2 max-w-[65ch] text-ink-soft text-pretty">
            Corre la red del sitio sobre <code className="font-mono text-ink">{IMAGEN}</code> ({LADO}×{LADO}, sin
            redimensionar) y compara con Colab. Pasa si cada clase difiere ≤ {TOLERANCIA}.
          </p>
        </div>
        <Boton tamano="sm" onClick={repetir} disabled={estado.fase === "cargando"}>
          Repetir prueba
        </Boton>
      </header>

      {estado.fase === "cargando" && (
        <div className="rounded-tarjeta border border-line bg-surface px-5 py-4 shadow-tarjeta" aria-live="polite">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-ink">{estado.etapa}</span>
            <span className="text-ink-soft tabular-nums">{Math.round(estado.progreso * 100)} %</span>
          </div>
          <Barra valor={estado.progreso} className="mt-2" etiqueta="Progreso de la prueba" />
        </div>
      )}
      {estado.fase === "error" && (
        <Aviso titulo="No se pudo correr la prueba">
          <p>{estado.mensaje}</p>
        </Aviso>
      )}
      {referenciaMal && (
        <Aviso titulo="Referencia de Colab mal escrita">
          <p>
            REFERENCIA_COLAB en app/dev/probar/probar.tsx tiene {REFERENCIA_COLAB.length} números; deben ser 3, en el orden{" "}
            {CLASES.join(", ")}.
          </p>
        </Aviso>
      )}

      <div className="grid gap-6 lg:grid-cols-[auto_minmax(0,1fr)]">
        <Placa className="p-4 sm:p-5">
          <Etiqueta className="px-1">Lo que ve la red · {LADO}×{LADO}</Etiqueta>
          <Pozo className="mt-3 w-fit p-3">
            <canvas
              ref={canvasRef}
              width={LADO}
              height={LADO}
              className="block size-48 rounded-xl [image-rendering:pixelated]"
              aria-label={`Imagen de prueba ${IMAGEN}, ${LADO}×${LADO}`}
            />
          </Pozo>
          {r && (
            <div className="mt-4 flex max-w-48 flex-wrap gap-2">
              <Chip>
                RGB {r.pixeles.min}–{r.pixeles.max}
              </Chip>
              <Chip>backend {r.backend}</Chip>
              <Chip>
                tensores {r.tensores.antes} → {r.tensores.despues}
                {r.tensores.antes === r.tensores.despues ? " · sin fugas" : " · ¡FUGA!"}
              </Chip>
              {r.pixeles.transparentes > 0 && <Chip>{r.pixeles.transparentes} px con transparencia</Chip>}
            </div>
          )}
        </Placa>

        <Placa className="p-4 sm:p-5">
          <Etiqueta className="px-1">Probabilidades</Etiqueta>
          <Pozo className="mt-3 overflow-x-auto px-4 py-3">
            <table className="w-full text-left tabular-nums">
              <thead className="text-xs text-ink-soft uppercase">
                <tr>
                  <th className="py-2 pr-4 font-semibold">Clase</th>
                  <th className="py-2 pr-4 font-semibold">Sitio</th>
                  <th className="py-2 pr-4 font-semibold">Colab</th>
                  <th className="py-2 pr-4 font-semibold">Diferencia</th>
                  <th className="py-2 font-semibold">≤ {TOLERANCIA}</th>
                </tr>
              </thead>
              <tbody className="text-ink">
                {CLASES.map((clase, i) => {
                  const d = difs?.[i];
                  return (
                    <tr key={clase}>
                      <td className="py-2 pr-4 font-semibold">{NOMBRE[clase]}</td>
                      <td className="py-2 pr-4 font-mono">{r ? f4(r.probs[i]) : "…"}</td>
                      <td className="py-2 pr-4 font-mono">{hayReferencia ? f4(REFERENCIA_COLAB[i]) : "—"}</td>
                      <td className="py-2 pr-4 font-mono">{d === undefined ? "—" : f4(d)}</td>
                      <td className="py-2">
                        {d === undefined ? (
                          <span className="text-ink-soft">—</span>
                        ) : (
                          <span className="inline-flex items-center gap-2">
                            <Marca relleno={d <= TOLERANCIA ? "bg-organic" : "bg-warn"} />
                            {d <= TOLERANCIA ? "sí" : "no"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Pozo>
          {r && ganadora >= 0 && (
            <p className="mt-3 px-1 text-sm text-ink-soft">
              La red dice <strong className="text-ink">{NOMBRE[CLASES[ganadora]]}</strong> ({f4(r.probs[ganadora])}). ¿Es lo que
              hay en la foto? Si no, el orden de clases está mal aunque la paridad pase.
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-4 px-1">
            <div className="flex items-center gap-3">
              <Marca
                relleno={veredicto === "PASS" ? "bg-organic" : veredicto === "FAIL" ? "bg-warn" : "bg-ink-soft"}
                className="size-4"
              />
              <span className="text-4xl font-semibold tracking-tight text-ink" aria-live="polite">
                {veredicto ?? (r ? "SIN REFERENCIA" : "…")}
              </span>
            </div>
            {r && !hayReferencia && !referenciaMal && (
              <p className="max-w-[45ch] text-sm text-ink-soft">
                Pega los 3 números de Colab en <code className="font-mono text-ink">REFERENCIA_COLAB</code> (
                app/dev/probar/probar.tsx) y guarda: la página se vuelve a correr sola.
              </p>
            )}
          </div>
        </Placa>
      </div>

      <Placa className="p-4 sm:p-5">
        <Etiqueta className="px-1">Latencia</Etiqueta>
        {r ? (
          <div className="mt-2 flex flex-wrap items-baseline gap-x-8 gap-y-2 px-1 text-ink">
            <p>
              <span className="text-sm text-ink-soft">Mediana de {REPETICIONES} · </span>
              <strong className="text-3xl font-semibold tabular-nums">{r.medianaMs.toFixed(1)} ms</strong>
            </p>
            <p className="inline-flex items-center gap-2 text-sm">
              <Marca relleno={r.medianaMs <= META_MS ? "bg-organic" : "bg-warn"} />
              {r.medianaMs <= META_MS ? `dentro de la meta (≤ ${META_MS} ms)` : `fuera de la meta (≤ ${META_MS} ms)`}
            </p>
            <p className="text-sm text-ink-soft tabular-nums">
              primera {r.primeraMs.toFixed(1)} ms · mín {Math.min(...r.tiempos).toFixed(1)} · máx{" "}
              {Math.max(...r.tiempos).toFixed(1)} ms
            </p>
          </div>
        ) : (
          <p className="mt-2 px-1 text-sm text-ink-soft">…</p>
        )}
      </Placa>

      {r && veredicto === "FAIL" && difs && <QueRevisar r={r} />}
    </div>
  );
}

function QueRevisar({ r }: { r: Resultado }) {
  const orden = ordenQueCoincide(r.probs, REFERENCIA_COLAB);
  const difsBGR = r.probsBGR ? diferencias(r.probsBGR, REFERENCIA_COLAB) : null;
  const bgrPasa = difsBGR ? pasa(difsBGR) : false;
  return (
    <Placa className="p-4 sm:p-5">
      <Etiqueta className="px-1">Qué revisar</Etiqueta>
      <ol className="mt-3 list-decimal space-y-3 pl-6 text-sm text-ink-soft marker:font-semibold marker:text-ink">
        <li>
          <strong className="text-ink">Rango de píxeles.</strong> El sitio manda {r.pixeles.min}–{r.pixeles.max} como float32,
          sin normalizar. En Colab <code className="font-mono text-ink">x</code> debe ser 0–255: sin{" "}
          <code className="font-mono text-ink">/ 255.0</code> y sin <code className="font-mono text-ink">preprocess_input</code>,
          porque la capa Rescaling ya está dentro del modelo.
        </li>
        <li>
          <strong className="text-ink">Orden de canales.</strong>{" "}
          {bgrPasa
            ? "Con R y B intercambiados SÍ coincide: Colab le pasó la imagen en BGR (típico de cv2.imread). Convierte con cv2.cvtColor(img, cv2.COLOR_BGR2RGB) y vuelve a sacar la referencia."
            : `Con R y B intercambiados tampoco coincide (diferencia máx. ${difsBGR ? f4(Math.max(...difsBGR)) : "—"}): no es el orden de canales.`}
        </li>
        <li>
          <strong className="text-ink">Orden de clases.</strong>{" "}
          {orden
            ? `Reordenando sí coincide: Colab reporta las clases como [${orden.join(", ")}]. Copia en ese orden la salida cruda de model.predict o revisa class_names (image_dataset_from_directory las ordena alfabéticamente).`
            : "Ningún reordenamiento de las 3 clases coincide: no es el orden de clases."}
        </li>
        <li>
          <strong className="text-ink">Misma imagen y mismo modelo.</strong> La referencia debe salir de este mismo PNG de{" "}
          {LADO}×{LADO} (sin redimensionar ni pasar por JPG en Colab) y del mismo model.json que está en public/model/.
        </li>
      </ol>
    </Placa>
  );
}
