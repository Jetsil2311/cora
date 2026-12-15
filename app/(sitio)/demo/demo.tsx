"use client";

import {
  ArrowCounterClockwise,
  Brain,
  ClockCounterClockwise,
  Crop,
  Cpu,
  Presentation,
  SlidersHorizontal,
  Target,
  VideoCamera,
} from "@phosphor-icons/react/ssr";
import { memo, useState, useSyncExternalStore, type RefObject } from "react";
import { Interruptor, Segmentado } from "@/components/controles";
import { PanelArduino, PlacaSimulada } from "@/components/demo/arduino";
import { BarrasConfianza, PantallaDecision } from "@/components/demo/decision";
import { FilaEstados } from "@/components/demo/estados";
import { Historial as HistorialBase } from "@/components/demo/historial";
import { PozoVideo, SelectorCamara } from "@/components/pozo-video";
import { Aviso, Barra, Boton, BotonEnlace, CabeceraTarjeta, Chip, Placa } from "@/components/ui";
import { argmax, RELLENO } from "@/lib/clases";
import type { PlacaVirtual } from "@/lib/simulador";
import { ESCENAS } from "@/lib/sintetico";
import { RUTA_PRESENTACION } from "@/lib/sitio";
import { useDemo, type EstadoModelo } from "@/lib/usar-demo";

const Historial = memo(HistorialBase);
const ICONO = { size: 18, weight: "bold" } as const;

export function Demo() {
  const { vistaRef, ...d } = useDemo();
  const [ajustando, setAjustando] = useState(false);
  const simulada = d.entrada === "simulada";
  const conectado = d.conexion === "conectado";
  const objetoEnPlaca = d.probs ? argmax(d.probs) !== "vacio" : false;
  const pctUmbral = ((d.umbral - 0.5) / (0.99 - 0.5)) * 100;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className="min-w-0 max-w-2xl">
          <h1 className="text-3xl leading-[1.1] font-semibold tracking-tight text-ink sm:text-4xl">Demo en vivo</h1>
          <p className="mt-2 text-base text-ink-soft sm:text-lg">
            Coloca un objeto en la placa: la red lo clasifica y el servo lo envía a su compartimento.
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <Segmentado
            etiqueta="Fuente de la lectura"
            tamano="sm"
            valor={d.entrada}
            alCambiar={d.setEntrada}
            className="w-full sm:w-auto"
            opciones={[
              { id: "red", nombre: "Cámara y red" },
              { id: "simulada", nombre: "Simulación" },
            ]}
          />
          <BotonEnlace href={RUTA_PRESENTACION} tamano="sm" className="w-full sm:w-auto">
            <Presentation {...ICONO} aria-hidden="true" />
            Modo presentación
          </BotonEnlace>
        </div>
      </header>

      <EstadoDelModelo modelo={d.modelo} simulada={simulada} usarSimulada={() => d.setEntrada("simulada")} />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* ── cámara ── */}
        <Placa className="lg:col-span-7" aria-labelledby="t-camara">
          <CabeceraTarjeta id="t-camara" icono={<VideoCamera {...ICONO} />} titulo="Cámara">
            <SelectorCamara camara={d.camara} />
            {d.camara.estado === "encendida" && (
              <Boton tamano="sm" aria-pressed={ajustando} onClick={() => setAjustando((a) => !a)}>
                <Crop {...ICONO} aria-hidden="true" />
                {ajustando ? "Guardar zona" : "Ajustar zona de análisis"}
              </Boton>
            )}
          </CabeceraTarjeta>
          <PozoVideo
            className="mt-5"
            videoRef={d.videoRef}
            camara={d.camara}
            recorte={d.recorte}
            setRecorte={d.setRecorte}
            ajustando={ajustando}
            tamEntrada={d.tamEntrada}
            vacio={
              simulada && d.camara.estado !== "encendida" ? (
                <div className="flex max-w-sm flex-col items-center gap-4">
                  <p className="text-lg font-semibold">Simulación sin cámara</p>
                  <Boton tamano="sm" onClick={() => d.camara.encender()}>
                    <VideoCamera {...ICONO} aria-hidden="true" />
                    Encender cámara
                  </Boton>
                </div>
              ) : undefined
            }
          />
          {ajustando && (
            <p className="mt-3 text-sm text-ink-soft">
              Arrastra el cuadro sobre la placa y su esquina para el tamaño. Se guarda en este navegador.
            </p>
          )}
          {simulada && (
            <div className="mt-5 space-y-4 rounded-xl border border-line bg-canvas p-4">
              <div>
                <p className="mb-2 text-sm font-medium text-ink">Objeto simulado en la placa</p>
                <Segmentado
                  etiqueta="Objeto simulado en la placa"
                  valor={d.escena}
                  alCambiar={d.setEscena}
                  className="grid-flow-row grid-cols-2 rounded-2xl sm:grid-flow-col sm:grid-cols-none sm:rounded-full"
                  opciones={ESCENAS.map((e) => ({
                    id: e.id,
                    nombre: e.id === "vacio" ? "Ninguno" : e.nombre,
                    marca: e.id === "organico" ? RELLENO.organico : e.id === "inorganico" ? RELLENO.inorganico : undefined,
                  }))}
                />
              </div>
              <Interruptor activo={d.atorar} alCambiar={d.setAtorar} etiqueta="Simular objeto atorado" />
            </div>
          )}
        </Placa>

        {/* ── resultado ── */}
        <Placa className="lg:col-span-5" aria-labelledby="t-resultado">
          <CabeceraTarjeta id="t-resultado" icono={<Target {...ICONO} />} titulo="Resultado" />
          <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-5">
            <PantallaDecision inst={d.inst} probs={d.probs} ms={d.ms} simulada={simulada} vacio={d.vacio} />
            <figure className="flex flex-col items-center gap-2">
              <canvas
                ref={vistaRef}
                width={d.tamEntrada}
                height={d.tamEntrada}
                className="block size-20 rounded-lg bg-sunken ring-1 ring-line [image-rendering:pixelated] sm:size-24"
                aria-label={`Imagen que recibe la red, ${d.tamEntrada} por ${d.tamEntrada} píxeles`}
              />
              <figcaption className="text-center text-xs leading-tight text-ink-soft">
                Entrada de la red
                <br />
                <span className="font-mono tabular-nums">
                  {d.tamEntrada}×{d.tamEntrada} px
                </span>
              </figcaption>
            </figure>
          </div>
          <div className="mt-6 border-t border-line pt-5">
            <h3 className="mb-4 text-sm font-medium text-ink">Probabilidad por clase</h3>
            <BarrasConfianza probs={d.probs} umbral={d.umbral} vacio={d.vacio} />
          </div>
          {!simulada && d.modelo.estado === "listo" && d.modelo.clasificador.conHuella && (
            <div className="mt-5 rounded-xl bg-sunken p-4">
              <p className="text-sm text-ink">
                ¿La placa vacía sale como objeto? Con la placa <strong>vacía</strong> y sin manos a la vista, toca el botón: la demo
                aprende cómo se ve ahora, con esta cámara y esta luz.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Boton tamano="sm" variante="primario" disabled={d.aprendiendo != null} onClick={() => void d.aprenderVacio()}>
                  {d.aprendiendo != null ? `Aprendiendo… ${d.aprendiendo}/10` : "Aprender placa vacía"}
                </Boton>
                {d.aprendidas > 0 && (
                  <Boton tamano="sm" variante="fantasma" onClick={d.olvidarVacio}>
                    Olvidar lo aprendido
                  </Boton>
                )}
                <span className="text-xs text-ink-soft tabular-nums" aria-live="polite">
                  {d.aprendidas > 0 ? `${d.aprendidas} fotos aprendidas en este celular` : "Nada aprendido aún"}
                </span>
              </div>
            </div>
          )}
        </Placa>

        {/* ── ciclo ── */}
        <Placa className="lg:col-span-12" aria-labelledby="t-ciclo">
          <CabeceraTarjeta id="t-ciclo" icono={<Brain {...ICONO} />} titulo="Ciclo de decisión">
            <Boton tamano="sm" variante="fantasma" onClick={d.reiniciarCiclo}>
              <ArrowCounterClockwise {...ICONO} aria-hidden="true" />
              Reiniciar ciclo
            </Boton>
          </CabeceraTarjeta>
          <div className="mt-5">
            <FilaEstados inst={d.inst} />
          </div>
        </Placa>

        {/* ── Arduino ── */}
        <Placa className="lg:col-span-7" aria-labelledby="t-arduino">
          <CabeceraTarjeta id="t-arduino" icono={<Cpu {...ICONO} />} titulo="Arduino y servo" />
          <div className="mt-5">
            <PanelArduino
              soportado={d.soportaSerial}
              conexion={d.conexion}
              detalle={d.detalle}
              simulador={d.simulador}
              setSimulador={d.setSimulador}
              conectar={d.conectar}
              desconectar={d.desconectar}
              enviar={(l) => void d.enviarLetra(l)}
              consola={d.consola}
              ocupado={d.cicloOcupado}
            />
          </div>
        </Placa>

        <div className="grid min-w-0 content-start gap-6 lg:col-span-5">
          {/* ── ajustes ── */}
          <Placa aria-labelledby="t-ajustes">
            <CabeceraTarjeta id="t-ajustes" icono={<SlidersHorizontal {...ICONO} />} titulo="Ajustes de decisión" />
            <div className="mt-5">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="umbral" className="text-sm font-medium text-ink">
                  Umbral para orgánico
                </label>
                <span className="rounded-full bg-sunken px-2.5 py-0.5 font-mono text-sm font-semibold text-ink tabular-nums">
                  {d.umbral.toFixed(2)}
                </span>
              </div>
              <input
                id="umbral"
                type="range"
                min={0.5}
                max={0.99}
                step={0.01}
                value={d.umbral}
                onChange={(e) => d.setUmbral(Number(e.target.value))}
                className="rango mt-2 w-full"
                style={{ ["--pct" as string]: `${pctUmbral}%` }}
                aria-describedby="umbral-ayuda"
              />
              <div className="mt-1 flex justify-between text-xs text-ink-soft" aria-hidden="true">
                <span>0.50 · menos estricto</span>
                <span>0.99 · más estricto</span>
              </div>
              <p id="umbral-ayuda" className="mt-3 text-xs text-ink-soft">
                Si orgánico no alcanza este valor, el objeto va a inorgánico.
              </p>
            </div>
            <div className="mt-5 border-t border-line pt-5">
              <Interruptor
                activo={d.auto}
                alCambiar={d.setAuto}
                etiqueta="Mover la placa automáticamente"
                descripcion="Apagado: la red sigue leyendo y el servo queda quieto"
              />
            </div>
          </Placa>

          {/* ── placa ── */}
          <Placa aria-labelledby="t-placa">
            <h2 id="t-placa" className="sr-only">
              Posición de la placa
            </h2>
            <PlacaEnPantalla placaRef={d.placaRef} objeto={objetoEnPlaca} espejo={!d.simulador && conectado} />
          </Placa>
        </div>

        {/* ── historial ── */}
        <Placa className="lg:col-span-12" aria-labelledby="t-historial">
          <CabeceraTarjeta
            id="t-historial"
            icono={<ClockCounterClockwise {...ICONO} />}
            titulo="Historial"
            detalle="Se guarda en este navegador (máximo 1000 objetos)"
          />
          <div className="mt-5">
            <Historial
              filas={d.filas}
              marcarReal={d.marcarReal}
              borrar={d.borrarHistorial}
              descargarCSV={d.descargarCSV}
              umbral={d.umbral}
              aplicarUmbral={d.setUmbral}
            />
          </div>
        </Placa>
      </div>
    </div>
  );
}

function PlacaEnPantalla({
  placaRef,
  objeto,
  espejo,
}: {
  placaRef: RefObject<PlacaVirtual>;
  objeto: boolean;
  espejo: boolean;
}) {
  const angulo = useSyncExternalStore(
    (fn) => placaRef.current.suscribir(fn),
    () => placaRef.current.leerAngulo(),
    () => 90,
  );
  return <PlacaSimulada angulo={angulo} objeto={objeto} espejo={espejo} />;
}

function EstadoDelModelo({
  modelo,
  simulada,
  usarSimulada,
}: {
  modelo: EstadoModelo;
  simulada: boolean;
  usarSimulada: () => void;
}) {
  if (modelo.estado === "listo") {
    const c = modelo.clasificador;
    return (
      <ul className="flex flex-wrap gap-2" aria-label="Estado de la red">
        <li>
          <Chip className="text-ink">
            <span className="size-2 rounded-full bg-organic" aria-hidden="true" />
            Red cargada{c.version ? ` v${c.version}` : ""}
          </Chip>
        </li>
        <li>
          <Chip>{c.formato === "graph-model" ? "TF.js graph model" : "TF.js layers model"}</Chip>
        </li>
        <li>
          <Chip>
            Entrada {c.tamEntrada}×{c.tamEntrada} px
          </Chip>
        </li>
        <li>
          <Chip>Cálculo en {c.backend === "webgl" ? "GPU (WebGL)" : c.backend.toUpperCase()}</Chip>
        </li>
      </ul>
    );
  }
  if (modelo.estado === "cargando") {
    return (
      <div className="rounded-tarjeta border border-line bg-surface px-5 py-4" aria-live="polite">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-medium text-ink">Cargando la red neuronal: {modelo.etapa}</span>
          <span className="font-mono text-ink-soft tabular-nums">{Math.round(modelo.progreso * 100)} %</span>
        </div>
        <Barra valor={modelo.progreso} className="mt-3" etiqueta="Progreso de carga de la red" />
      </div>
    );
  }
  if (simulada) return null;
  return (
    <Aviso titulo={modelo.codigo === "no-encontrado" ? "Todavía no hay modelo publicado" : "No se pudo cargar la red"}>
      <p>{modelo.mensaje}</p>
      <Boton tamano="sm" className="mt-3" onClick={usarSimulada}>
        Usar simulación
      </Boton>
    </Aviso>
  );
}
