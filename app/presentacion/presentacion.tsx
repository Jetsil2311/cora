"use client";

import {
  Crosshair,
  ArrowsInSimple,
  ArrowsOutSimple,
  Check,
  Flask,
  Moon,
  Plug,
  Sun,
  Warning,
  X,
} from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { leerResultado, NOMBRE_TITULO } from "@/components/demo/decision";
import { MarcaWiJean } from "@/components/logo";
import { GraficaSerie } from "@/components/presentacion/grafica-serie";
import { MedidorPlaca, useAnguloPlaca } from "@/components/presentacion/medidor-placa";
import { RedNeuronalEnVivo } from "@/components/presentacion/red-neuronal";
import { BotonVideoDemo, useVideoDemo, VentanaVideoDemo, type VideoDemo } from "@/components/presentacion/video-demo";
import { PozoVideo } from "@/components/pozo-video";
import { Boton, cx } from "@/components/ui";
import { TEMA_PRESENTACION } from "@/lib/ajustes";
import { CLASES, type Clase } from "@/lib/clases";
import { ESTADOS_CICLO, type Instantanea } from "@/lib/decision";
import { contar } from "@/lib/historial";
import { CENTRO } from "@/lib/simulador";
import { ESCENAS } from "@/lib/sintetico";
import { SITIO } from "@/lib/sitio";
import { useDemo, type Demo } from "@/lib/usar-demo";
import { useAlmacen } from "@/lib/usar-persistido";

const PANEL = "min-w-0 rounded-tarjeta border border-line bg-surface/85 shadow-tarjeta backdrop-blur-sm";
const ROTULO = "text-[11px] font-semibold tracking-[0.14em] text-ink-soft uppercase";

const TEXTO_CLASE: Record<Clase, string> = { organico: "text-organic", inorganico: "text-inorganic", vacio: "text-empty" };
const BORDE_CLASE: Record<Clase, string> = { organico: "border-organic/60", inorganico: "border-inorganic/60", vacio: "border-line" };
const FONDO_CLASE: Record<Clase, string> = { organico: "bg-organic/10", inorganico: "bg-inorganic/10", vacio: "bg-transparent" };
const ANILLO_CLASE: Record<Clase, string> = { organico: "ring-organic/70", inorganico: "ring-inorganic/70", vacio: "ring-transparent" };
const MARCA_CLASE: Record<Clase, string> = { organico: "bg-organic", inorganico: "bg-inorganic", vacio: "bg-empty" };
const BRILLO: Record<"organico" | "inorganico" | "warn", string> = {
  organico: "bg-organic shadow-[0_0_70px_12px_var(--color-organic)]",
  inorganico: "bg-inorganic shadow-[0_0_70px_12px_var(--color-inorganic)]",
  warn: "bg-warn shadow-[0_0_70px_12px_var(--color-warn)]",
};

const ETAPAS = ESTADOS_CICLO.filter((e) => e.id !== "cargar");

function suscribirPantallaCompleta(fn: () => void) {
  document.addEventListener("fullscreenchange", fn);
  return () => document.removeEventListener("fullscreenchange", fn);
}

function alternarPantallaCompleta() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.().catch(() => undefined);
}

export function Presentacion() {
  const d = useDemo();
  const tema = useAlmacen(TEMA_PRESENTACION);
  const pantallaCompleta = useSyncExternalStore(
    suscribirPantallaCompleta,
    () => !!document.fullscreenElement,
    () => false,
  );
  const [inactivo, setInactivo] = useState(false);
  const angulo = useAnguloPlaca(d.placaRef);
  // El video se abre encima de todo; la demo sigue corriendo y conserva su estado.
  const video = useVideoDemo();

  const resultado = leerResultado(d.inst, d.probs);
  const decidido = resultado.tipo === "decidido";
  const claseDecidida = decidido ? resultado.clase : null;

  // La animación de la red lee la clase decidida sin pasar por React.
  const resaltadoRef = useRef<Clase | null>(null);
  useEffect(() => {
    resaltadoRef.current = claseDecidida;
  }, [claseDecidida]);

  // Los controles se esconden tras unos segundos sin mover el mouse (en pantalla completa).
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const actividad = () => {
      setInactivo(false);
      clearTimeout(t);
      t = setTimeout(() => setInactivo(true), 3500);
    };
    const tecla = (e: KeyboardEvent) => {
      actividad();
      const destino = e.target as HTMLElement;
      if (destino.closest("input, select, textarea")) return;
      if (e.key === "f" || e.key === "F") alternarPantallaCompleta();
    };
    t = setTimeout(() => setInactivo(true), 3500);
    window.addEventListener("pointermove", actividad);
    window.addEventListener("keydown", tecla);
    return () => {
      clearTimeout(t);
      window.removeEventListener("pointermove", actividad);
      window.removeEventListener("keydown", tecla);
    };
  }, []);

  const ocultarControles = inactivo && pantallaCompleta;

  return (
    <div
      className={cx(
        tema === "oscuro" && "tema-oscuro",
        "relative isolate min-h-dvh bg-canvas text-ink lg:h-dvh lg:overflow-hidden",
        ocultarControles && "cursor-none",
      )}
    >
      <div
        aria-hidden="true"
        className="rejilla-puntos pointer-events-none absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_50%_40%,black_35%,transparent_85%)]"
      />
      <div className="mx-auto flex min-h-dvh max-w-[2200px] flex-col gap-3 p-3 sm:gap-4 sm:p-4 lg:h-dvh lg:min-h-0 xl:p-5">
        <Barra d={d} tema={tema} pantallaCompleta={pantallaCompleta} ocultar={ocultarControles} video={video} />

        <main
          inert={video.abierto}
          className="grid gap-3 sm:gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)_auto]"
        >
          <h1 className="sr-only">
            {SITIO.nombre}: {SITIO.lema}, en vivo
          </h1>
          <PanelCamara d={d} claseDecidida={claseDecidida} />

          <div className="flex min-w-0 flex-col gap-3 sm:gap-4 lg:col-span-5 lg:min-h-0">
            <PanelResultado d={d} />
            <section className={cx(PANEL, "flex min-h-[260px] flex-col p-4 lg:min-h-0 lg:flex-1 alto:p-5")} aria-label="Red neuronal">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 className={ROTULO}>Red neuronal</h2>
                <p className="font-mono text-xs text-ink-soft">MobileNetV2 · α 0.35 · entrada {d.tamEntrada}×{d.tamEntrada} px</p>
              </div>
              <div className="relative mt-2 min-h-0 flex-1">
                <RedNeuronalEnVivo probsRef={d.probsRef} resaltadoRef={resaltadoRef} className="absolute inset-0" />
              </div>
            </section>
          </div>

          <div className="grid gap-3 sm:gap-4 md:grid-cols-2 lg:col-span-12 lg:grid-cols-12">
            <PanelCiclo inst={d.inst} className="md:col-span-2 lg:col-span-5" />
            <section className={cx(PANEL, "flex flex-col p-4 lg:col-span-3 alto:p-5")} aria-label="Probabilidad en los últimos 12 segundos">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h2 className={ROTULO}>Últimos 12 s</h2>
                <ul className="flex gap-3 text-xs text-ink-soft">
                  {CLASES.map((c) => (
                    <li key={c} className="flex items-center gap-1.5">
                      <span className={cx("h-0.5 w-3 rounded-full", MARCA_CLASE[c])} aria-hidden="true" />
                      {NOMBRE_TITULO[c]}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-3 h-28 min-h-0 lg:h-auto lg:min-h-16 lg:flex-1">
                <GraficaSerie serie={d.serie} umbral={d.umbral} />
              </div>
            </section>
            <section className={cx(PANEL, "flex flex-col p-4 lg:col-span-2 alto:p-5")} aria-label="Posición de la placa">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className={ROTULO}>Placa</h2>
                <p className="font-mono text-sm font-semibold text-ink tabular-nums">
                  {angulo - CENTRO > 0 ? "+" : ""}
                  {angulo - CENTRO}°
                </p>
              </div>
              <div className="mt-2 h-32 min-h-0 lg:h-auto lg:min-h-16 lg:flex-1">
                <MedidorPlaca angulo={angulo} />
              </div>
            </section>
            <PanelCifras d={d} className="lg:col-span-2" />
          </div>
        </main>
      </div>

      {video.montado && <VentanaVideoDemo abierto={video.abierto} onCerrar={video.cerrar} />}
    </div>
  );
}

/* ───────────────────────── barra superior ───────────────────────── */

function Barra({
  d,
  tema,
  pantallaCompleta,
  ocultar,
  video,
}: {
  d: Demo;
  tema: "oscuro" | "claro";
  pantallaCompleta: boolean;
  ocultar: boolean;
  video: VideoDemo;
}) {
  const simulada = d.entrada === "simulada";
  const conectado = d.conexion === "conectado";
  const red =
    d.modelo.estado === "listo"
      ? { texto: "Red lista", tono: "bg-organic" }
      : d.modelo.estado === "cargando"
        ? { texto: `Cargando red ${Math.round(d.modelo.progreso * 100)} %`, tono: "bg-warn" }
        : { texto: "Red sin cargar", tono: "bg-warn" };
  const placa = d.simulador
    ? { texto: "Placa simulada", tono: "bg-inorganic" }
    : conectado
      ? { texto: "Arduino conectado", tono: "bg-organic" }
      : { texto: "Arduino desconectado", tono: "bg-line-strong" };
  const camaraOn = d.camara.estado === "encendida";

  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 lg:flex-nowrap">
      <div className="flex min-w-0 items-center gap-3">
        <MarcaWiJean className="size-10" />
        <div className="min-w-0">
          <p className="text-xl leading-tight font-semibold tracking-tight">{SITIO.nombre}</p>
          <p className="truncate text-xs text-ink-soft">
            {SITIO.lema} · {SITIO.evento}
          </p>
        </div>
      </div>

      <ul className="flex flex-wrap items-center gap-2 text-xs font-medium lg:ml-auto" aria-label="Estado del sistema">
        <Pastilla tono={red.tono}>{red.texto}</Pastilla>
        {simulada ? (
          <Pastilla tono="bg-accent">Entrada simulada</Pastilla>
        ) : (
          <Pastilla tono={camaraOn ? "bg-organic" : "bg-line-strong"}>{camaraOn ? "Cámara activa" : "Cámara apagada"}</Pastilla>
        )}
        <Pastilla tono={placa.tono}>{placa.texto}</Pastilla>
      </ul>

      <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
        {/* Fuera del grupo que se esconde: el video siempre está a un clic. */}
        <BotonVideoDemo video={video} />
        <div
          inert={video.abierto}
          className={cx(
            "flex flex-wrap items-center gap-2 transition-opacity duration-500 lg:flex-nowrap",
            ocultar && "pointer-events-none opacity-0",
          )}
        >
          {!d.simulador && !conectado && (
            <Boton tamano="sm" variante="primario" onClick={d.conectar} disabled={!d.soportaSerial || d.conexion === "conectando"}>
              <Plug size={16} weight="bold" aria-hidden="true" />
              Conectar Arduino
            </Boton>
          )}
          {!simulada && d.modelo.estado === "listo" && d.modelo.clasificador.conHuella && (
            <Boton
              tamano="sm"
              variante="fantasma"
              disabled={d.aprendiendo != null}
              onClick={() => void d.aprenderVacio()}
              title="Con la placa vacía y sin manos: aprende cómo se ve con esta cámara y esta luz"
            >
              <Crosshair size={16} weight="bold" aria-hidden="true" />
              {d.aprendiendo != null ? `Aprendiendo… ${d.aprendiendo}/10` : "Aprender placa vacía"}
              {d.aprendiendo == null && d.aprendidas > 0 && (
                <span className="font-mono text-xs text-ink-soft tabular-nums">({d.aprendidas})</span>
              )}
            </Boton>
          )}
          <Boton
            tamano="sm"
            variante="fantasma"
            aria-pressed={simulada}
            onClick={() => d.setEntrada(simulada ? "red" : "simulada")}
          >
            <Flask size={16} weight="bold" aria-hidden="true" />
            Simulación
          </Boton>
          <Boton
            tamano="icono"
            variante="fantasma"
            onClick={() => TEMA_PRESENTACION.escribir(tema === "oscuro" ? "claro" : "oscuro")}
            aria-label={tema === "oscuro" ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
            title={tema === "oscuro" ? "Tema claro" : "Tema oscuro"}
          >
            {tema === "oscuro" ? <Sun size={18} weight="bold" /> : <Moon size={18} weight="bold" />}
          </Boton>
          <Boton
            tamano="icono"
            variante="fantasma"
            onClick={alternarPantallaCompleta}
            aria-label={pantallaCompleta ? "Salir de pantalla completa" : "Pantalla completa (F)"}
            title={pantallaCompleta ? "Salir de pantalla completa" : "Pantalla completa (F)"}
          >
            {pantallaCompleta ? <ArrowsInSimple size={18} weight="bold" /> : <ArrowsOutSimple size={18} weight="bold" />}
          </Boton>
          <Link
            href="/demo"
            className="boton size-9 text-ink-soft hover:bg-sunken hover:text-ink"
            aria-label="Salir de la presentación"
            title="Salir de la presentación"
          >
            <X size={18} weight="bold" />
          </Link>
        </div>
      </div>
    </header>
  );
}

function Pastilla({ tono, children }: { tono: string; children: ReactNode }) {
  return (
    <li className="inline-flex h-7 items-center gap-2 rounded-full border border-line bg-surface/80 px-3 text-ink">
      <span className={cx("size-2 rounded-full", tono)} aria-hidden="true" />
      {children}
    </li>
  );
}

/* ───────────────────────── cámara ───────────────────────── */

function PanelCamara({ d, claseDecidida }: { d: Demo; claseDecidida: Clase | null }) {
  const simulada = d.entrada === "simulada";
  const encendida = d.camara.estado === "encendida";
  const analizando = d.inst.estado === "detectado" || d.inst.estado === "estabilizar";
  const color = claseDecidida ? TEXTO_CLASE[claseDecidida] : analizando ? "text-accent" : "text-blanco/85";

  return (
    <section
      className={cx(PANEL, "relative overflow-hidden p-2 sm:p-2.5 lg:col-span-7 lg:min-h-0")}
      aria-label="Cámara en vivo"
    >
      <div
        className={cx(
          "relative aspect-[4/3] rounded-[calc(var(--radius-tarjeta)-6px)] ring-4 transition-[box-shadow] duration-300 lg:aspect-auto lg:h-full",
          claseDecidida ? ANILLO_CLASE[claseDecidida] : "ring-transparent",
        )}
      >
        <PozoVideo
          videoRef={d.videoRef}
          camara={d.camara}
          recorte={d.recorte}
          setRecorte={d.setRecorte}
          tamEntrada={d.tamEntrada}
          variante="escenario"
          llenar
          analizando={analizando}
          colorVisor={color}
          className="absolute inset-0 h-full rounded-[calc(var(--radius-tarjeta)-6px)]"
        />

        {encendida && (
          <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-full bg-negro/60 px-3 py-1.5 text-xs font-semibold tracking-[0.12em] text-blanco uppercase backdrop-blur-sm">
            <span className="size-2 rounded-full bg-accent motion-safe:animate-latido" aria-hidden="true" />
            En vivo
          </div>
        )}
        {encendida && d.cuadrosPorSegundo != null && (
          <div className="pointer-events-none absolute top-3 right-3 rounded-full bg-negro/60 px-3 py-1.5 font-mono text-xs text-blanco/90 backdrop-blur-sm tabular-nums">
            {d.cuadrosPorSegundo.toFixed(1)} imágenes/s
          </div>
        )}

        {d.modelo.estado === "cargando" && !simulada && (
          <div className="absolute inset-x-4 bottom-4 rounded-xl bg-negro/70 px-4 py-3 text-blanco backdrop-blur-sm">
            <div className="flex justify-between text-sm">
              <span>Cargando la red neuronal</span>
              <span className="font-mono tabular-nums">{Math.round(d.modelo.progreso * 100)} %</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-blanco/20">
              <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${d.modelo.progreso * 100}%` }} />
            </div>
          </div>
        )}
        {d.modelo.estado === "error" && !simulada && (
          <div className="absolute inset-x-4 bottom-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-negro/75 px-4 py-3 text-blanco backdrop-blur-sm">
            <p className="min-w-0 text-sm">
              <Warning size={16} weight="bold" className="mr-1.5 inline text-warn" aria-hidden="true" />
              No se pudo cargar la red.
            </p>
            <Boton tamano="sm" variante="primario" onClick={() => d.setEntrada("simulada")}>
              Usar simulación
            </Boton>
          </div>
        )}

        {simulada && (
          <div
            className="absolute inset-x-3 bottom-3 flex flex-wrap items-center gap-2 rounded-2xl bg-negro/70 p-2 text-blanco backdrop-blur-sm"
            role="radiogroup"
            aria-label="Objeto simulado en la placa"
          >
            <span className="px-2 text-xs font-medium text-blanco/75">Objeto simulado</span>
            {ESCENAS.map((e) => (
              <button
                key={e.id}
                type="button"
                role="radio"
                aria-checked={d.escena === e.id}
                onClick={() => d.setEscena(e.id)}
                className="boton h-8 px-3 text-sm text-blanco/85 hover:bg-blanco/10 aria-checked:bg-blanco aria-checked:text-negro"
              >
                {e.id === "vacio" ? "Ninguno" : e.nombre}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/* ───────────────────────── resultado, luz y probabilidades ───────────────────────── */

function PanelResultado({ d }: { d: Demo }) {
  const r = leerResultado(d.inst, d.probs);
  const estado = d.inst.estado;
  const decidido = r.tipo === "decidido" && r.clase;
  const atorado = r.tipo === "atorado";
  const lampara = decidido ? (r.clase === "organico" ? "organico" : "inorganico") : atorado ? "warn" : null;
  const moviendo = estado === "mover";

  let titulo: string;
  let detalle: string;
  if (decidido && r.clase) {
    titulo = NOMBRE_TITULO[r.clase];
    const lado = r.clase === "organico" ? "orgánico" : "inorgánico";
    detalle =
      estado === "decidir"
        ? "Enviando la orden al servo"
        : estado === "mover"
          ? d.inst.sacudiendo
            ? `Sacudiendo la placa para soltarlo (intento ${d.inst.reintentos})`
            : d.inst.reinclinando
              ? `Inclinando otra vez hacia ${lado} (intento ${d.inst.reintentos})`
              : `Servo inclinando la placa hacia ${lado}`
          : "Comprobando que la placa quedó vacía";
  } else if (atorado) {
    titulo = "Atorado";
    detalle = "Retira el objeto con la mano para continuar";
  } else if (r.tipo === "cargando") {
    titulo = "Preparando";
    detalle = "Cargando la red neuronal";
  } else if (estado === "detectado" || estado === "estabilizar") {
    titulo = "Analizando";
    detalle = "Esperando a que la lectura se estabilice";
  } else {
    titulo = "En espera";
    detalle = "Coloca un objeto sobre la placa";
  }

  return (
    <section
      className={cx(
        PANEL,
        "relative overflow-hidden p-4 transition-colors duration-300 alto:p-6",
        decidido && r.clase ? BORDE_CLASE[r.clase] : atorado ? "border-warn/60" : "",
      )}
      aria-label="Decisión"
    >
      {decidido && r.clase && <div className={cx("absolute inset-0 -z-10", FONDO_CLASE[r.clase])} aria-hidden="true" />}
      <div className="flex items-center gap-5 alto:gap-7">
        <Lampara tono={lampara} latiendo={moviendo || atorado} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className={ROTULO}>{decidido ? "Decisión" : "Estado"}</h2>
            {r.duda && <span className="rounded-full bg-warn px-2 py-0.5 text-[11px] font-semibold text-on-warn">En duda: va a inorgánico</span>}
          </div>
          <p
            className={cx(
              "mt-1 truncate leading-[1.08] font-semibold tracking-tight",
              "text-[clamp(1.75rem,2.9vw,4rem)]",
              decidido && r.clase ? TEXTO_CLASE[r.clase] : atorado ? "text-warn-ink" : "text-ink",
            )}
            aria-live="polite"
          >
            {titulo}
          </p>
          <p className="mt-1.5 text-sm text-ink-soft alto:text-base">
            {decidido && r.confianza != null && (
              <span className="mr-3 font-semibold text-ink tabular-nums">Confianza {Math.round(r.confianza * 100)} %</span>
            )}
            {detalle}
            {!decidido && d.vacio?.similitud != null && (
              <span className="ml-3 font-mono text-ink-soft tabular-nums">
                Parecido a placa vacía {d.vacio.similitud.toFixed(2)} / {d.vacio.umbral.toFixed(2)}
              </span>
            )}
          </p>
        </div>
      </div>

      <Probabilidades d={d} />
    </section>
  );
}

/** La luz: apagada en espera; se enciende con el color de la clase al decidir y late mientras se mueve el servo. */
function Lampara({ tono, latiendo }: { tono: "organico" | "inorganico" | "warn" | null; latiendo: boolean }) {
  const anillo = tono === "organico" ? "bg-organic" : tono === "inorganico" ? "bg-inorganic" : "bg-warn";
  return (
    <div
      className="relative grid size-[clamp(60px,5.2vw,120px)] shrink-0 place-items-center"
      role="img"
      aria-label={tono ? "Luz de decisión encendida" : "Luz de decisión apagada"}
    >
      {tono && latiendo && <span className={cx("absolute inset-0 rounded-full motion-safe:animate-anillo", anillo)} />}
      <span
        className={cx(
          "relative size-full rounded-full border-4 transition-[background-color,box-shadow,border-color] duration-300",
          tono ? cx(BRILLO[tono], "border-blanco/35") : "border-line bg-sunken",
        )}
      />
      {tono ? (
        <span className="absolute top-[18%] left-[24%] size-[30%] rounded-full bg-blanco/45 blur-[6px]" />
      ) : (
        <span className="absolute inset-[30%] rounded-full border-2 border-dashed border-line-strong" />
      )}
    </div>
  );
}

function Probabilidades({ d }: { d: Demo }) {
  const p = d.probs;
  const gana = p ? p.indexOf(Math.max(...p)) : -1;
  return (
    <div className="mt-4 border-t border-line pt-3 alto:mt-6 alto:pt-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className={ROTULO}>Probabilidad en tiempo real</h3>
        <p className="hidden font-mono text-xs text-ink-soft sm:block">umbral orgánico {d.umbral.toFixed(2)}</p>
      </div>
      <ul className="mt-2 space-y-1.5 alto:mt-3 alto:space-y-3">
        {CLASES.map((c, i) => {
          const v = p?.[i] ?? 0;
          return (
            <li key={c} className="grid grid-cols-[6.5rem_minmax(0,1fr)_4rem] items-center gap-3 alto:grid-cols-[7.5rem_minmax(0,1fr)_5rem]">
              <span className={cx("flex items-center gap-2 text-sm font-medium alto:text-base", i === gana ? "text-ink" : "text-ink-soft")}>
                <span className={cx("size-2.5 rounded-full", MARCA_CLASE[c])} aria-hidden="true" />
                {NOMBRE_TITULO[c]}
              </span>
              <div
                className="relative h-3 rounded-full bg-sunken ring-1 ring-line ring-inset alto:h-4"
                role="meter"
                aria-label={`Probabilidad de ${NOMBRE_TITULO[c]}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(v * 100)}
              >
                <div className={cx("h-full rounded-full transition-[width] duration-200 ease-out", MARCA_CLASE[c])} style={{ width: `${v * 100}%` }} />
                {c === "organico" && (
                  <span
                    className="absolute -top-1.5 -bottom-1.5 w-0.5 -translate-x-1/2 rounded-full bg-ink"
                    style={{ left: `${d.umbral * 100}%` }}
                    aria-hidden="true"
                  />
                )}
              </div>
              <span className={cx("text-right font-mono text-lg font-semibold tabular-nums alto:text-2xl", i === gana ? "text-ink" : "text-ink-soft")}>
                {p ? Math.round(v * 100) : 0}
                <span className="text-sm text-ink-soft">%</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ───────────────────────── ciclo ───────────────────────── */

function PanelCiclo({ inst, className }: { inst: Instantanea; className?: string }) {
  const atorado = inst.estado === "atorado";
  const actual = ETAPAS.findIndex((e) => e.id === inst.estado);
  const enCiclo = actual >= 1;
  return (
    <section className={cx(PANEL, "flex flex-col p-4 alto:p-5", className)} aria-label="Ciclo de decisión">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className={ROTULO}>Ciclo de decisión</h2>
        <p className={cx("min-w-0 text-sm", atorado ? "font-semibold text-warn-ink" : "text-ink-soft")} aria-live="polite">
          {inst.mensaje}
        </p>
      </div>
      <ol className="mt-3 grid grid-cols-6 gap-1 lg:my-auto">
        {ETAPAS.map((e, i) => {
          const activo = i === actual;
          const hecho = enCiclo && i < actual;
          return (
            <li key={e.id} className="relative flex min-w-0 flex-col items-center gap-1.5" aria-current={activo ? "step" : undefined}>
              {i > 0 && (
                <span
                  className={cx("absolute top-[15px] right-1/2 left-[-50%] -z-10 h-0.5 transition-colors duration-300", hecho || activo ? "bg-accent" : "bg-line")}
                  aria-hidden="true"
                />
              )}
              <span
                className={cx(
                  "grid size-8 place-items-center rounded-full border-2 text-xs font-semibold transition-all duration-300 tabular-nums",
                  activo
                    ? "border-accent bg-accent text-on-accent shadow-[0_0_24px_2px_var(--color-accent)]"
                    : hecho
                      ? "border-accent bg-surface text-accent-ink"
                      : "border-line bg-surface text-ink-faint",
                )}
              >
                {hecho ? <Check size={14} weight="bold" aria-hidden="true" /> : i + 1}
              </span>
              <span className={cx("w-full truncate text-center text-[11px] sm:text-xs", activo ? "font-semibold text-ink" : "text-ink-soft")}>
                {e.id === "verificar" ? "Verificar" : e.nombre}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
        <div
          className={cx("h-full rounded-full transition-[width] duration-200", atorado ? "bg-warn" : "bg-accent")}
          style={{ width: `${Math.round(inst.progreso * 100)}%` }}
        />
      </div>
    </section>
  );
}

/* ───────────────────────── cifras ───────────────────────── */

function PanelCifras({ d, className }: { d: Demo; className?: string }) {
  const c = contar(d.filas);
  const ms = d.ms;
  const cifras = [
    { t: "ms por foto", v: d.entrada === "simulada" || ms == null ? "--" : ms < 10 ? ms.toFixed(1) : String(Math.round(ms)) },
    { t: "Clasificados", v: String(c.total) },
    { t: "Orgánico", v: String(c.organico), m: "bg-organic" },
    { t: "Inorgánico", v: String(c.inorganico), m: "bg-inorganic" },
  ];
  return (
    <section className={cx(PANEL, "p-4 alto:p-5", className)} aria-label="Cifras de la sesión">
      <h2 className={ROTULO}>En números</h2>
      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4 lg:grid-cols-2 alto:gap-y-3">
        {cifras.map((k) => (
          <div key={k.t} className="min-w-0">
            <dt className="flex min-w-0 items-center gap-1.5 truncate text-xs text-ink-soft">
              {k.m && <span className={cx("size-1.5 shrink-0 rounded-full", k.m)} aria-hidden="true" />}
              {k.t}
            </dt>
            <dd className="font-mono text-lg leading-6 font-semibold text-ink tabular-nums alto:text-2xl alto:leading-8">{k.v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
