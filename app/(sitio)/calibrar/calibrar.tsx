"use client";

/**
 * Calibración de «vacío»: sube o toma fotos, márcalas como «placa vacía» o «con
 * objeto», mira su parecido con las referencias y elige el umbral. El umbral de
 * aquí es solo para probar: el que usa la demo es UMBRAL_SIMILITUD_VACIO en lib/vacio.ts.
 */
import { Camera, Images, Trash } from "@phosphor-icons/react/ssr";
import { useEffect, useMemo, useRef, useState } from "react";
import { Segmentado } from "@/components/controles";
import { Copiar } from "@/components/copiar";
import { PozoVideo, SelectorCamara } from "@/components/pozo-video";
import { Aviso, Barra, Boton, CabeceraTarjeta, cx, Encabezado, Marca, Placa } from "@/components/ui";
import { dibujarRecorte } from "@/lib/camara";
import { RELLENO } from "@/lib/clases";
import { cargarModelo, type Clasificador } from "@/lib/modelo";
import { cargarImagen, recorteCentral } from "@/lib/referencias-vacio";
import { useCamara, useRecorte } from "@/lib/usar-camara";
import { useDelNavegador } from "@/lib/usar-persistido";
import { sugerirUmbral, UMBRAL_SIMILITUD_VACIO } from "@/lib/vacio";

const CLAVE_BANDERA = "cora.debug.vacio";

/** La bandera: ?debug=1 la enciende (y se recuerda), ?debug=0 la apaga. */
function leerBandera(): boolean {
  const q = new URLSearchParams(window.location.search).get("debug");
  if (q === "1") return true;
  if (q === "0") return false;
  try {
    return localStorage.getItem(CLAVE_BANDERA) === "1";
  } catch {
    return false;
  }
}

type Etiqueta = "vacia" | "objeto";
const OPCIONES_ETIQUETA = [
  { id: "vacia" as const, nombre: "Placa vacía", marca: RELLENO.vacio },
  { id: "objeto" as const, nombre: "Con objeto", marca: "bg-accent" },
];

interface Muestra {
  id: number;
  nombre: string;
  /** Miniatura: exactamente lo que vio la red. */
  url: string;
  etiqueta: Etiqueta;
  similitud: number | null;
  /** Parecido de cada zona (lado×lado), para marcar dónde está lo que no parece placa vacía. */
  mapa: number[] | null;
  /** Probabilidades de la red sin la regla de vacío: [orgánico, inorgánico, vacío]. */
  probsRed: readonly number[];
}

type EstadoRed =
  | { fase: "cargando"; progreso: number; etapa: string }
  | { fase: "listo"; c: Clasificador }
  | { fase: "error"; mensaje: string };

export function Calibrar() {
  const activa = useDelNavegador(leerBandera, false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("debug");
    try {
      if (q === "1") localStorage.setItem(CLAVE_BANDERA, "1");
      if (q === "0") localStorage.removeItem(CLAVE_BANDERA);
    } catch {
      /* sin almacenamiento */
    }
  }, []);

  if (!activa) {
    return (
      <div className="space-y-6">
        <Encabezado titulo="Calibrar «vacío»">Herramienta de depuración oculta.</Encabezado>
        <Aviso tono="info" titulo="Está apagada">
          Abre <span className="font-mono">/calibrar?debug=1</span> para encenderla en este navegador.
        </Aviso>
      </div>
    );
  }
  return <Herramienta />;
}

function Herramienta() {
  const [red, setRed] = useState<EstadoRed>({ fase: "cargando", progreso: 0, etapa: "Preparando" });
  const [muestras, setMuestras] = useState<Muestra[]>([]);
  const [etiqueta, setEtiqueta] = useState<Etiqueta>("vacia");
  const [umbral, setUmbral] = useState(UMBRAL_SIMILITUD_VACIO);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const siguienteId = useRef(1);
  const inputCamara = useRef<HTMLInputElement>(null);
  const inputArchivos = useRef<HTMLInputElement>(null);

  // Cámara del bote (opcional): mismo recorte que /demo y /capturar.
  const videoRef = useRef<HTMLVideoElement>(null);
  const camara = useCamara(videoRef);
  const { recorte, leerRecorte, setRecorte } = useRecorte();

  useEffect(() => {
    let vivo = true;
    cargarModelo((progreso, etapa) => vivo && setRed({ fase: "cargando", progreso, etapa }))
      .then((c) => vivo && setRed({ fase: "listo", c }))
      .catch((e: unknown) => vivo && setRed({ fase: "error", mensaje: (e as Error).message }));
    return () => {
      vivo = false;
    };
  }, []);

  const c = red.fase === "listo" ? red.c : null;

  /** Pasa un lienzo tam×tam por la red y lo agrega a la lista. */
  async function analizar(lienzo: HTMLCanvasElement, nombre: string) {
    if (!c) return;
    const r = await c.clasificar(lienzo);
    const m: Muestra = {
      id: siguienteId.current++,
      nombre,
      url: lienzo.toDataURL("image/png"),
      etiqueta,
      similitud: r.vacio.similitud,
      mapa: r.vacio.mapa,
      probsRed: r.probsRed,
    };
    setMuestras((prev) => [m, ...prev]);
  }

  async function alElegirArchivos(lista: FileList | null) {
    if (!c || !lista?.length) return;
    setOcupado(true);
    setError(null);
    try {
      for (const f of Array.from(lista)) {
        const img = await cargarImagen(f);
        await analizar(recorteCentral(img, c.tamEntrada), f.name);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado(false);
      if (inputCamara.current) inputCamara.current.value = "";
      if (inputArchivos.current) inputArchivos.current.value = "";
    }
  }

  async function cuadroDeCamara() {
    if (!c || !videoRef.current) return;
    const lienzo = document.createElement("canvas");
    if (!dibujarRecorte(videoRef.current, leerRecorte(), lienzo, c.tamEntrada)) return;
    await analizar(lienzo, `cámara ${new Date().toLocaleTimeString()}`);
  }

  const vacias = muestras.filter((m) => m.etiqueta === "vacia" && m.similitud != null).map((m) => m.similitud!);
  const conObjeto = muestras.filter((m) => m.etiqueta === "objeto" && m.similitud != null).map((m) => m.similitud!);
  const sugerido = sugerirUmbral(vacias, conObjeto);
  const aciertosVacias = vacias.filter((s) => s >= umbral).length;
  const aciertosObjeto = conObjeto.filter((s) => s < umbral).length;

  // La tira de puntos usa la misma escala 0…1 que el deslizador (con 10 px de aire a cada lado).
  const pos = (s: number) => `calc(10px + (100% - 20px) * ${Math.min(1, Math.max(0, s))})`;

  const refs = c?.referencias;
  const miniaturasRefs = useMemo(() => refs?.lienzos.map((l) => l.toDataURL("image/png")) ?? [], [refs]);

  return (
    <div className="space-y-6">
      <Encabezado titulo="Calibrar «vacío»">
        Toma fotos de la placa vacía y con objetos, y mira qué tanto se parecen a las referencias. Elige el umbral que
        separe los dos grupos y cópialo a <span className="font-mono text-base">lib/vacio.ts</span>.
      </Encabezado>

      {/* ── estado de la red y referencias ── */}
      <Placa>
        <CabeceraTarjeta titulo="Referencias de la placa vacía" detalle="Fotos de public/vacio_refs/, cargadas al iniciar" />
        {red.fase === "cargando" && (
          <div className="mt-4">
            <p className="text-sm text-ink-soft">{red.etapa}…</p>
            <Barra valor={red.progreso} className="mt-2" etiqueta="Carga de la red" />
          </div>
        )}
        {red.fase === "error" && (
          <Aviso className="mt-4" titulo="No cargó la red">
            {red.mensaje}
          </Aviso>
        )}
        {refs && c && (
          <div className="mt-4 space-y-3">
            {!c.conHuella ? (
              <Aviso titulo="Este modelo no deja leer el embedding">
                «Vacío» queda en manos de la red. Hace falta un graph-model o layers-model con una capa de promedio global.
              </Aviso>
            ) : refs.fotos.length === 0 ? (
              <Aviso titulo="Todavía no hay fotos de referencia">
                Copia fotos de la placa vacía a <span className="font-mono">public/vacio_refs/</span> y recarga. Mientras
                tanto la similitud sale vacía y «vacío» depende solo de la red.
              </Aviso>
            ) : (
              <p className="text-sm text-ink">
                {refs.fotos.length} {refs.fotos.length === 1 ? "foto" : "fotos"}
                {refs.aumentadas && " (con aumentos: volteos, giros, brillo, contraste y recortes)"} → {refs.cuantas} zonas
                de {refs.lado}×{refs.lado} por foto, listas en {(refs.ms / 1000).toFixed(1)} s.
              </p>
            )}
            {refs.fallidas.length > 0 && (
              <p className="text-sm text-warn-ink">No se pudieron abrir: {refs.fallidas.join(", ")}</p>
            )}
            {miniaturasRefs.length > 0 && (
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {miniaturasRefs.map((u, i) => (
                  // eslint-disable-next-line @next/next/no-img-element -- miniaturas generadas en el navegador
                  <img key={i} src={u} alt="" className="size-14 shrink-0 rounded-lg ring-1 ring-line" />
                ))}
              </div>
            )}
          </div>
        )}
      </Placa>

      {/* ── agregar fotos ── */}
      <Placa>
        <CabeceraTarjeta titulo="Fotos de prueba" detalle="Se recortan al cuadrado central, igual que la entrada de la red" />
        <div className="mt-4 space-y-4">
          <div>
            <p className="mb-2 text-sm font-medium text-ink">Las fotos que agregues ahora son:</p>
            <Segmentado opciones={OPCIONES_ETIQUETA} valor={etiqueta} alCambiar={setEtiqueta} etiqueta="Etiqueta de las fotos" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Boton variante="primario" tamano="lg" disabled={!c || ocupado} onClick={() => inputCamara.current?.click()}>
              <Camera size={18} weight="bold" aria-hidden="true" />
              Tomar foto
            </Boton>
            <Boton tamano="lg" disabled={!c || ocupado} onClick={() => inputArchivos.current?.click()}>
              <Images size={18} weight="bold" aria-hidden="true" />
              Subir fotos
            </Boton>
          </div>
          {/* capture="environment" abre directo la cámara trasera del celular */}
          <input ref={inputCamara} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void alElegirArchivos(e.target.files)} />
          <input ref={inputArchivos} type="file" accept="image/*" multiple hidden onChange={(e) => void alElegirArchivos(e.target.files)} />
          {error && <p className="text-sm text-warn-ink">{error}</p>}

          <details className="rounded-xl border border-line px-4 py-3">
            <summary className="cursor-pointer text-sm font-medium text-ink">Usar la cámara del bote (mismo recorte que la demo)</summary>
            <div className="mt-3 space-y-3">
              <SelectorCamara camara={camara} />
              <PozoVideo
                videoRef={videoRef}
                camara={camara}
                recorte={recorte}
                setRecorte={setRecorte}
                tamEntrada={c?.tamEntrada ?? 96}
              />
              <Boton disabled={!c || camara.estado !== "encendida"} onClick={() => void cuadroDeCamara()}>
                <Camera size={18} weight="bold" aria-hidden="true" />
                Analizar este cuadro
              </Boton>
            </div>
          </details>
        </div>
      </Placa>

      {/* ── umbral ── */}
      <Placa>
        <CabeceraTarjeta titulo="Umbral" detalle={`En la demo: ${UMBRAL_SIMILITUD_VACIO.toFixed(3)} (lib/vacio.ts)`} />
        <div className="mt-5">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="umbral-vacio" className="text-sm font-medium text-ink">
              Umbral de prueba
            </label>
            <span className="rounded-full bg-sunken px-2.5 py-0.5 font-mono text-sm font-semibold text-ink tabular-nums">
              {umbral.toFixed(3)}
            </span>
          </div>
          <input
            id="umbral-vacio"
            type="range"
            min={0}
            max={1}
            step={0.005}
            value={umbral}
            onChange={(e) => setUmbral(Number(e.target.value))}
            className="rango mt-3 w-full"
            style={{ ["--pct" as string]: `${umbral * 100}%` }}
          />

          {/* Tira: cada punto es una foto; a la derecha de la línea cuenta como vacío. */}
          <div className="relative mt-6 h-10 rounded-xl bg-sunken ring-1 ring-line ring-inset" aria-hidden="true">
            <span className="absolute top-0 bottom-0 w-0.5 -translate-x-1/2 bg-ink" style={{ left: pos(umbral) }} />
            {muestras
              .filter((m) => m.similitud != null)
              .map((m) => (
                <span
                  key={m.id}
                  className={cx(
                    "absolute size-3 -translate-x-1/2 rounded-full ring-2 ring-surface",
                    m.etiqueta === "vacia" ? cx(RELLENO.vacio, "top-2") : "top-5 bg-accent",
                  )}
                  style={{ left: pos(m.similitud!) }}
                />
              ))}
          </div>
          <div className="mt-1 flex justify-between font-mono text-xs text-ink-soft tabular-nums">
            <span>0.00</span>
            <span>1.00</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
            <span className="flex items-center gap-1.5">
              <Marca relleno={RELLENO.vacio} /> Placa vacía (arriba)
            </span>
            <span className="flex items-center gap-1.5">
              <Marca relleno="bg-accent" /> Con objeto (abajo)
            </span>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line">
            <div className="bg-surface px-4 py-3">
              <dt className="text-xs font-medium text-ink-soft">Vacías reconocidas</dt>
              <dd className="mt-0.5 text-xl font-semibold text-ink tabular-nums">
                {aciertosVacias}/{vacias.length}
              </dd>
            </div>
            <div className="bg-surface px-4 py-3">
              <dt className="text-xs font-medium text-ink-soft">Objetos no confundidos</dt>
              <dd className="mt-0.5 text-xl font-semibold text-ink tabular-nums">
                {aciertosObjeto}/{conObjeto.length}
              </dd>
            </div>
          </dl>

          {sugerido ? (
            <div className="mt-4 space-y-3">
              <p className="text-sm text-ink">
                Sugerido: <span className="font-mono font-semibold">{sugerido.umbral.toFixed(3)}</span>{" "}
                <span className="text-ink-soft">
                  {sugerido.separadas
                    ? `(a medio camino; margen ${sugerido.margen.toFixed(3)})`
                    : "— los grupos se enciman: hacen falta más o mejores fotos de referencia"}
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Boton tamano="sm" onClick={() => setUmbral(sugerido.umbral)}>
                  Probar el sugerido
                </Boton>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-ink-soft">Agrega al menos una foto de cada tipo para ver un umbral sugerido.</p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-sunken px-3 py-2">
            <code className="min-w-0 flex-1 truncate font-mono text-xs text-ink">
              export const UMBRAL_SIMILITUD_VACIO = {umbral.toFixed(3)};
            </code>
            <Copiar texto={`export const UMBRAL_SIMILITUD_VACIO = ${umbral.toFixed(3)};`} />
          </div>
        </div>
      </Placa>

      {/* ── resultados ── */}
      <Placa>
        <CabeceraTarjeta titulo="Resultados" detalle={`${muestras.length} fotos`}>
          {muestras.length > 0 && (
            <Boton tamano="sm" variante="fantasma" onClick={() => setMuestras([])}>
              <Trash size={16} weight="bold" aria-hidden="true" />
              Borrar
            </Boton>
          )}
        </CabeceraTarjeta>
        <ul className="mt-4 divide-y divide-line">
          {muestras.map((m) => {
            const dice = m.similitud != null && m.similitud >= umbral;
            const acierta = (m.etiqueta === "vacia") === dice;
            return (
              <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
                <Miniatura url={m.url} mapa={m.mapa} umbral={umbral} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{m.nombre}</p>
                  <p className="font-mono text-sm font-semibold text-ink tabular-nums">
                    parecido {m.similitud == null ? "--" : m.similitud.toFixed(3)}
                  </p>
                  <p className="font-mono text-xs text-ink-soft tabular-nums">
                    red: org {m.probsRed[0].toFixed(2)} · inorg {m.probsRed[1].toFixed(2)}
                  </p>
                  <p className={cx("mt-0.5 text-xs font-medium", acierta ? "text-organic-ink" : "text-warn-ink")}>
                    {dice ? "Vacío" : "Decide la red"} · {acierta ? "bien" : "mal"}
                  </p>
                </div>
                <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:flex-col sm:items-end">
                  <Segmentado
                    tamano="sm"
                    opciones={[
                      { id: "vacia" as const, nombre: "Vacía" },
                      { id: "objeto" as const, nombre: "Objeto" },
                    ]}
                    valor={m.etiqueta}
                    alCambiar={(v) => setMuestras((prev) => prev.map((x) => (x.id === m.id ? { ...x, etiqueta: v } : x)))}
                    etiqueta={`Etiqueta de ${m.nombre}`}
                  />
                  {m.etiqueta === "vacia" && (
                    <a href={m.url} download={`vacio_${m.id}.png`} className="text-xs text-accent-ink underline">
                      Bajar recorte para vacio_refs
                    </a>
                  )}
                </div>
              </li>
            );
          })}
          {muestras.length === 0 && <li className="py-6 text-center text-sm text-ink-soft">Todavía no hay fotos.</li>}
        </ul>
      </Placa>
    </div>
  );
}

/**
 * Recorte que vio la red con su mapa de zonas encima: las zonas que no llegan al
 * umbral se marcan en coral. Así se ve si lo que baja el parecido es el objeto, una
 * sombra o una mano.
 */
function Miniatura({ url, mapa, umbral }: { url: string; mapa: number[] | null; umbral: number }) {
  const lado = mapa ? Math.round(Math.sqrt(mapa.length)) : 0;
  return (
    <div className="relative size-20 shrink-0 overflow-hidden rounded-lg ring-1 ring-line">
      {/* eslint-disable-next-line @next/next/no-img-element -- recorte generado en el navegador */}
      <img src={url} alt="" className="size-full" />
      {mapa && lado > 0 && (
        <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${lado}, 1fr)` }} aria-hidden="true">
          {mapa.map((v, i) => (
            <span key={i} className={v < umbral ? "bg-accent/45 ring-1 ring-accent ring-inset" : ""} title={v.toFixed(3)} />
          ))}
        </div>
      )}
    </div>
  );
}
