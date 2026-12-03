"use client";

import { memo, useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { Interruptor, Segmentado } from "@/components/controles";
import { PanelArduino, PlacaSimulada } from "@/components/demo/arduino";
import { BarrasConfianza, PantallaDecision } from "@/components/demo/decision";
import { FilaEstados } from "@/components/demo/estados";
import { Historial as HistorialBase } from "@/components/demo/historial";
import { PozoVideo, SelectorCamara } from "@/components/pozo-video";
import { Aviso, Barra, Boton, Etiqueta, Marca, Placa } from "@/components/ui";
import { AUTOMATICO, HISTORIAL, SIMULADOR, UMBRAL } from "@/lib/ajustes";
import { dibujarRecorte } from "@/lib/camara";
import { argmax, RELLENO, type Probabilidades } from "@/lib/clases";
import { Decisor, type Accion, type Instantanea, type Letra } from "@/lib/decision";
import { aCSV, descargarArchivo, horaCorta, MAXIMO_FILAS, sello, type Real } from "@/lib/historial";
import { cargarModelo, type Clasificador, type CodigoError } from "@/lib/modelo";
import { ArduinoSerial, serialSoportado, type EstadoConexion } from "@/lib/serial";
import { PlacaVirtual } from "@/lib/simulador";
import { ESCENAS, probabilidadesSinteticas, type Escena } from "@/lib/sintetico";
import { TAMANO_ENTRADA } from "@/lib/sitio";
import { useCamara, useRecorte } from "@/lib/usar-camara";
import { useAlmacen, useDelNavegador } from "@/lib/usar-persistido";

const Historial = memo(HistorialBase);
const PERIODO_MS = 200; // ~5 inferencias por segundo
const INST_INICIAL: Instantanea = new Decisor().instantanea();

type EstadoModelo =
  | { estado: "cargando"; progreso: number; etapa: string }
  | { estado: "listo"; clasificador: Clasificador }
  | { estado: "error"; codigo: CodigoError | "otro"; mensaje: string };

type LineaConsola = { t: string; dir: "→" | "←"; texto: string };

export function Demo() {
  // ── cámara y recorte ──
  const videoRef = useRef<HTMLVideoElement>(null);
  const camara = useCamara(videoRef);
  const { recorte, leerRecorte, setRecorte } = useRecorte();
  const [ajustando, setAjustando] = useState(false);
  const vistaRef = useRef<HTMLCanvasElement>(null);

  // ── red ──
  const [modelo, setModelo] = useState<EstadoModelo>({ estado: "cargando", progreso: 0, etapa: "Preparando" });
  const clasificadorRef = useRef<Clasificador | null>(null);
  const [entrada, setEntradaEstado] = useState<"red" | "simulada">("red");
  const entradaRef = useRef<"red" | "simulada">("red");
  const [escena, setEscenaEstado] = useState<Escena>("vacio");
  const escenaRef = useRef<Escena>("vacio");
  const [atorar, setAtorar] = useState(false);
  const atorarRef = useRef(false);

  // ── ajustes que sobreviven a recargas ──
  const umbral = useAlmacen(UMBRAL);
  const simulador = useAlmacen(SIMULADOR);
  const auto = useAlmacen(AUTOMATICO);
  const filas = useAlmacen(HISTORIAL);
  const soportaSerial = useDelNavegador(serialSoportado, true);

  // ── estado en vivo ──
  const decisorRef = useRef(new Decisor());
  const [inst, setInst] = useState<Instantanea>(INST_INICIAL);
  const [probs, setProbs] = useState<Probabilidades | null>(null);
  const [ms, setMs] = useState<number | null>(null);

  // ── Arduino ──
  const serialRef = useRef<ArduinoSerial | null>(null);
  const placaRef = useRef(new PlacaVirtual());
  const [conexion, setConexion] = useState<EstadoConexion>("desconectado");
  const [detalle, setDetalle] = useState<string | null>(null);
  const [consola, setConsola] = useState<LineaConsola[]>([]);

  // Las filas nuevas continúan la numeración del historial guardado.
  useEffect(() => {
    decisorRef.current.continuarDesde(HISTORIAL.leer().reduce((m, f) => Math.max(m, f.id), 0));
  }, []);

  const anotar = useCallback((dir: LineaConsola["dir"], texto: string) => {
    setConsola((c) => [...c.slice(-29), { t: horaCorta(Date.now()), dir, texto }]);
  }, []);

  // ── acciones de la máquina de estados ──
  const enviarLetra = useCallback(
    async (letra: Letra) => {
      const enSimulador = SIMULADOR.leer();
      placaRef.current.emitir = enSimulador;
      placaRef.current.enviar(letra);
      anotar("→", letra);
      if (!enSimulador) {
        const ok = await serialRef.current?.enviar(letra);
        if (!ok) anotar("←", "(no se pudo mandar: Arduino desconectado)");
      }
    },
    [anotar],
  );

  const ejecutar = useCallback(
    (acciones: Accion[]) => {
      for (const a of acciones) {
        if (a.tipo === "enviar") void enviarLetra(a.letra);
        else
          HISTORIAL.escribir((prev) => {
            const i = prev.findIndex((f) => f.id === a.fila.id);
            if (i === -1) return [...prev, a.fila].slice(-MAXIMO_FILAS);
            const copia = prev.slice();
            copia[i] = { ...copia[i], ...a.fila };
            return copia;
          });
      }
    },
    [enviarLetra],
  );

  const refrescar = useCallback(() => setInst(decisorRef.current.instantanea()), []);

  const reiniciarCiclo = useCallback(() => {
    placaRef.current.reiniciar();
    ejecutar(decisorRef.current.reiniciar(performance.now()));
    refrescar();
  }, [ejecutar, refrescar]);

  const manejarLinea = useCallback(
    (origen: "serial" | "sim", linea: string) => {
      const activo = SIMULADOR.leer() ? "sim" : "serial";
      if (origen !== activo) return;
      anotar("←", linea);
      if (linea === "FIN") {
        ejecutar(decisorRef.current.paso({ tipo: "fin", t: performance.now() }));
        refrescar();
      }
    },
    [anotar, ejecutar, refrescar],
  );

  // ── carga del modelo (solo en esta página) ──
  useEffect(() => {
    let vivo = true;
    cargarModelo((progreso, etapa) => {
      if (vivo) setModelo({ estado: "cargando", progreso, etapa });
    })
      .then((c) => {
        if (!vivo) return;
        clasificadorRef.current = c;
        setModelo({ estado: "listo", clasificador: c });
        if (entradaRef.current === "red") {
          decisorRef.current.listo(performance.now());
          refrescar();
        }
      })
      .catch((e: unknown) => {
        if (!vivo) return;
        const codigo = (e as { codigo?: CodigoError }).codigo ?? "otro";
        setModelo({ estado: "error", codigo, mensaje: (e as Error).message });
      });
    return () => {
      vivo = false;
    };
  }, [refrescar]);

  // ── Arduino y placa virtual ──
  useEffect(() => {
    const s = new ArduinoSerial();
    serialRef.current = s;
    const placa = placaRef.current;
    s.alLinea = (l) => manejarLinea("serial", l);
    s.alEstado = (e, det) => {
      setConexion(e);
      setDetalle(det ?? null);
      if (e !== "conectado" && e !== "conectando" && !SIMULADOR.leer()) {
        // Siempre vuelve a Espera si se pierde el Arduino.
        ejecutar(decisorRef.current.reiniciar(performance.now()));
        refrescar();
      }
    };
    placa.alLinea = (l) => manejarLinea("sim", l);
    placa.alTerminar = (letra) => {
      // Con entrada simulada, el objeto cae al inclinar (salvo que se pida que se atore).
      if (entradaRef.current === "simulada" && (letra === "O" || letra === "I" || letra === "S") && !atorarRef.current) {
        escenaRef.current = "vacio";
        setEscenaEstado("vacio");
      }
    };

    let alConectar: (() => void) | null = null;
    if (serialSoportado()) {
      s.reconectarPrevio().catch(() => undefined);
      alConectar = () => void s.reconectarPrevio().catch(() => undefined);
      navigator.serial.addEventListener("connect", alConectar);
    }
    return () => {
      if (alConectar) navigator.serial.removeEventListener("connect", alConectar);
      void s.desconectar(true);
      serialRef.current = null;
      placa.reiniciar();
    };
  }, [ejecutar, manejarLinea, refrescar]);

  // ── bucle principal: ~5 cuadros por segundo, sin tareas en paralelo ──
  useEffect(() => {
    let vivo = true;
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    const decisor = decisorRef.current;
    const vuelta = async () => {
      const t0 = performance.now();
      const video = videoRef.current;
      const vista = vistaRef.current;
      let p: Probabilidades | null = null;
      let latencia: number | null = null;
      try {
        if (entradaRef.current === "red") {
          const c = clasificadorRef.current;
          if (c && video && vista && dibujarRecorte(video, leerRecorte(), vista, c.tamEntrada)) {
            const r = await c.clasificar(vista);
            p = r.probs;
            latencia = r.ms;
          }
        } else {
          if (video && vista) dibujarRecorte(video, leerRecorte(), vista, TAMANO_ENTRADA);
          p = probabilidadesSinteticas(escenaRef.current);
        }
      } catch (e) {
        console.error("Error en la inferencia", e);
      }
      if (!vivo) return;
      decisor.config.umbralOrganico = UMBRAL.leer();
      const ahora = performance.now();
      ejecutar(
        p && AUTOMATICO.leer() ? decisor.paso({ tipo: "cuadro", probs: p, t: ahora }) : decisor.paso({ tipo: "tick", t: ahora }),
      );
      if (p) setProbs(p);
      setMs(latencia);
      setInst(decisor.instantanea());
      temporizador = setTimeout(vuelta, Math.max(0, PERIODO_MS - (performance.now() - t0)));
    };
    void vuelta();
    return () => {
      vivo = false;
      clearTimeout(temporizador);
      ejecutar(decisor.reiniciar(performance.now()));
    };
  }, [videoRef, ejecutar, leerRecorte]);

  // ── controles ──
  const setEntrada = (v: "red" | "simulada") => {
    entradaRef.current = v;
    setEntradaEstado(v);
    setProbs(null);
    setMs(null);
    const d = decisorRef.current;
    const t = performance.now();
    if (v === "simulada" || clasificadorRef.current) {
      ejecutar(d.reiniciar(t));
      d.listo(t);
    } else {
      ejecutar(d.descargar(t));
    }
    refrescar();
  };

  const setEscena = (v: Escena) => {
    escenaRef.current = v;
    setEscenaEstado(v);
  };

  const setSimulador = (v: boolean) => {
    SIMULADOR.escribir(v);
    reiniciarCiclo();
    anotar("←", v ? "(modo simulador)" : "(modo Arduino)");
  };

  const setAuto = (v: boolean) => {
    AUTOMATICO.escribir(v);
    reiniciarCiclo();
  };

  const conectar = async () => {
    try {
      await serialRef.current?.conectar();
    } catch (e) {
      setConexion("error");
      setDetalle((e as Error).message);
    }
  };

  const setUmbral = useCallback((u: number) => UMBRAL.escribir(u), []);
  const marcarReal = useCallback((id: number, real: Real | undefined) => {
    HISTORIAL.escribir((prev) => prev.map((f) => (f.id === id ? { ...f, real } : f)));
  }, []);
  const borrarHistorial = useCallback(() => HISTORIAL.escribir([]), []);
  const descargarCSV = useCallback(() => {
    descargarArchivo(`cora-historial-${sello()}.csv`, aCSV(HISTORIAL.leer()), "text/csv;charset=utf-8");
  }, []);

  const cicloOcupado = inst.estado === "decidir" || inst.estado === "mover" || inst.estado === "verificar";
  const simulada = entrada === "simulada";
  const tam = modelo.estado === "listo" ? modelo.clasificador.tamEntrada : TAMANO_ENTRADA;
  const conectado = conexion === "conectado";
  const objetoEnPlaca = probs ? argmax(probs) !== "vacio" : false;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Etiqueta>Demostración en vivo</Etiqueta>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Pon un objeto sobre la placa.</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Segmentado
            etiqueta="Entrada de la red"
            tamano="sm"
            valor={entrada}
            alCambiar={setEntrada}
            opciones={[
              { id: "red", nombre: "Cámara + red" },
              { id: "simulada", nombre: "Entrada simulada" },
            ]}
          />
          <Boton
            tamano="sm"
            onClick={() => {
              if (document.fullscreenElement) void document.exitFullscreen();
              else void document.documentElement.requestFullscreen?.();
            }}
          >
            Pantalla completa
          </Boton>
        </div>
      </header>

      <EstadoDelModelo modelo={modelo} simulada={simulada} usarSimulada={() => setEntrada("simulada")} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* ── columna izquierda ── */}
        <div className="space-y-6">
          <Placa className="p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-1">
              <Etiqueta>Video en vivo</Etiqueta>
              <div className="flex flex-wrap items-center gap-2">
                <SelectorCamara camara={camara} />
                {camara.estado === "encendida" && (
                  <Boton tamano="sm" aria-pressed={ajustando} onClick={() => setAjustando((a) => !a)}>
                    {ajustando ? "Listo" : "Ajustar recorte"}
                  </Boton>
                )}
              </div>
            </div>
            <PozoVideo
              videoRef={videoRef}
              camara={camara}
              recorte={recorte}
              setRecorte={setRecorte}
              ajustando={ajustando}
              tamEntrada={tam}
              vacio={
                simulada && camara.estado !== "encendida" ? (
                  <div className="max-w-sm space-y-3">
                    <p className="text-lg font-semibold text-ink">Entrada simulada</p>
                    <p className="text-sm text-ink-soft">
                      La red no está mirando: elige abajo qué hay sobre la placa. Sirve para ensayar el servo, los estados y el
                      registro sin modelo ni cámara.
                    </p>
                    <Boton tamano="sm" onClick={() => camara.encender()}>
                      Encender cámara de todos modos
                    </Boton>
                  </div>
                ) : undefined
              }
            />
            {ajustando && (
              <p className="mt-3 px-1 text-sm text-ink-soft">
                Arrastra el cuadro para que cubra solo la placa; la esquina cambia el tamaño. También con las flechas y con + y −.
                Se guarda en este navegador y lo usa también /capturar.
              </p>
            )}
            {simulada && (
              <div className="mt-4 space-y-3">
                <Segmentado
                  etiqueta="Qué hay sobre la placa (simulado)"
                  valor={escena}
                  alCambiar={setEscena}
                  opciones={ESCENAS.map((e) => ({
                    ...e,
                    marca: e.id === "organico" ? RELLENO.organico : e.id === "inorganico" ? RELLENO.inorganico : undefined,
                  }))}
                />
                <div className="px-1 pt-1">
                  <Interruptor
                    activo={atorar}
                    alCambiar={(v) => {
                      atorarRef.current = v;
                      setAtorar(v);
                    }}
                    etiqueta="El objeto se atora"
                    descripcion="Para ensayar la sacudida y el aviso de objeto atorado."
                  />
                </div>
              </div>
            )}
          </Placa>

          <Placa className="p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3 px-1">
              <Etiqueta>Estados de la demostración</Etiqueta>
              <Boton tamano="sm" onClick={reiniciarCiclo}>
                Volver a Espera
              </Boton>
            </div>
            <FilaEstados inst={inst} />
          </Placa>
          <Placa className="p-4 sm:p-5">
            <PlacaEnPantalla placaRef={placaRef} objeto={objetoEnPlaca} espejo={!simulador && conectado} />
          </Placa>
        </div>

        {/* ── columna derecha ── */}
        <div className="space-y-6">
          <Placa className="p-4 sm:p-5">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4">
              <PantallaDecision inst={inst} probs={probs} ms={ms} simulada={simulada} />
              <div className="flex flex-col items-center gap-2">
                <div className="rounded-2xl bg-surface p-2 shadow-well">
                  <canvas
                    ref={vistaRef}
                    width={tam}
                    height={tam}
                    className="block size-24 rounded-xl bg-surface [image-rendering:pixelated] sm:size-28"
                    aria-label={`Lo que ve la red: el recorte reducido a ${tam}×${tam}`}
                  />
                </div>
                <span className="max-w-28 text-center text-[0.65rem] leading-tight font-semibold tracking-wider text-ink-soft uppercase">
                  Lo que ve la red · {tam}×{tam}
                </span>
              </div>
            </div>
            <div className="mt-6 px-1">
              <BarrasConfianza probs={probs} umbral={umbral} />
            </div>
            <div className="mt-7 px-1">
              <div className="flex items-center justify-between">
                <label htmlFor="umbral" className="font-semibold text-ink">
                  Umbral orgánico
                </label>
                <span className="rounded-full bg-surface px-3 py-0.5 font-mono text-sm font-semibold text-ink shadow-pressed tabular-nums">
                  {umbral.toFixed(2)}
                </span>
              </div>
              <input
                id="umbral"
                type="range"
                min={0.5}
                max={0.99}
                step={0.01}
                value={umbral}
                onChange={(e) => setUmbral(Number(e.target.value))}
                className="neu-range mt-1 w-full"
                aria-describedby="umbral-ayuda"
              />
              <p id="umbral-ayuda" className="text-xs text-ink-soft">
                Orgánico solo si su promedio llega al umbral; si no, inorgánico. Ante la duda, siempre inorgánico.
              </p>
              <div className="mt-6">
                <Interruptor
                  activo={auto}
                  alCambiar={setAuto}
                  etiqueta="Ciclo automático"
                  descripcion="Apágalo para calibrar: la red sigue mirando, pero la placa no se mueve."
                />
              </div>
            </div>
          </Placa>

          <Placa className="p-4 sm:p-5">
            <PanelArduino
              soportado={soportaSerial}
              conexion={conexion}
              detalle={detalle}
              simulador={simulador}
              setSimulador={setSimulador}
              conectar={conectar}
              desconectar={() => void serialRef.current?.desconectar()}
              enviar={(l) => void enviarLetra(l)}
              consola={consola}
              ocupado={cicloOcupado}
            />
          </Placa>

        </div>
      </div>

      <Placa className="p-4 sm:p-6">
        <div className="mb-5 px-1">
          <Etiqueta>Historial</Etiqueta>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Hora, clase, confianza y decisión</h2>
        </div>
        <Historial
          filas={filas}
          marcarReal={marcarReal}
          borrar={borrarHistorial}
          descargarCSV={descargarCSV}
          umbral={umbral}
          aplicarUmbral={setUmbral}
        />
      </Placa>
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
      <p className="flex flex-wrap gap-2 text-sm text-ink-soft">
        <span className="inline-flex items-center gap-2 rounded-full bg-surface py-1 pr-3 pl-1.5 text-ink shadow-pressed">
          <Marca relleno="bg-organic" className="ml-1" />
          Red cargada{c.version ? ` · v${c.version}` : ""}
        </span>
        <span className="rounded-full bg-surface px-3 py-1 shadow-pressed">
          {c.formato === "graph-model" ? "TF.js graph model" : "TF.js layers model"} · {c.tamEntrada}×{c.tamEntrada}
        </span>
        <span className="rounded-full bg-surface px-3 py-1 shadow-pressed">backend {c.backend}</span>
      </p>
    );
  }
  if (modelo.estado === "cargando") {
    return (
      <div className="rounded-3xl bg-surface px-5 py-4 shadow-raised" aria-live="polite">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-ink">Cargando la red · {modelo.etapa}</span>
          <span className="text-ink-soft tabular-nums">{Math.round(modelo.progreso * 100)} %</span>
        </div>
        <Barra valor={modelo.progreso} className="mt-2" etiqueta="Progreso de carga del modelo" />
      </div>
    );
  }
  if (simulada) return null;
  return (
    <Aviso titulo={modelo.codigo === "no-encontrado" ? "Todavía no hay modelo publicado" : "No se pudo cargar la red"}>
      <p>{modelo.mensaje}</p>
      <p className="mt-2">
        Mientras tanto puedes ensayar todo lo demás (estados, servo, simulador e historial) con la entrada simulada.
      </p>
      <Boton tamano="sm" className="mt-3" onClick={usarSimulada}>
        Usar entrada simulada
      </Boton>
    </Aviso>
  );
}
