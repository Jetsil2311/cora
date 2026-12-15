"use client";

/**
 * usar-demo.ts · el motor de la demostración en vivo, compartido por /demo y /presentacion.
 *
 * Cámara → recorte → red (o entrada simulada) → máquina de estados (decision.ts)
 * → letra al Arduino por Web Serial (o a la placa simulada) → historial.
 * Las dos páginas usan exactamente el mismo ciclo; solo cambia cómo se ve.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { AUTOMATICO, HISTORIAL, SIMULADOR, UMBRAL } from "./ajustes";
import { dibujarRecorte } from "./camara";
import type { Probabilidades } from "./clases";
import { Decisor, type Accion, type Instantanea, type Letra } from "./decision";
import { aCSV, descargarArchivo, horaCorta, MAXIMO_FILAS, sello, type Real } from "./historial";
import { cargarModelo, olvidarAprendidas, type Clasificador, type CodigoError } from "./modelo";
import { ArduinoSerial, serialSoportado, type EstadoConexion } from "./serial";
import { PlacaVirtual } from "./simulador";
import { probabilidadesSinteticas, type Escena } from "./sintetico";
import { TAMANO_ENTRADA } from "./sitio";
import type { InfoVacio } from "./vacio";
import { useCamara, useRecorte } from "./usar-camara";
import { useAlmacen, useDelNavegador } from "./usar-persistido";

const PERIODO_MS = 200; // ~5 inferencias por segundo
/** Lecturas que se guardan para la gráfica de /presentacion (60 × 200 ms = 12 s). */
export const LECTURAS_EN_SERIE = 60;
const INST_INICIAL: Instantanea = new Decisor().instantanea();

export type EstadoModelo =
  | { estado: "cargando"; progreso: number; etapa: string }
  | { estado: "listo"; clasificador: Clasificador }
  | { estado: "error"; codigo: CodigoError | "otro"; mensaje: string };

export type LineaConsola = { t: string; dir: "→" | "←"; texto: string };
export type Entrada = "red" | "simulada";

export function useDemo() {
  // ── cámara y recorte ──
  const videoRef = useRef<HTMLVideoElement>(null);
  const camara = useCamara(videoRef);
  const { recorte, leerRecorte, setRecorte } = useRecorte();
  /** Canvas visible con lo que ve la red (opcional). Si no hay, se usa uno interno. */
  const vistaRef = useRef<HTMLCanvasElement>(null);
  const lienzoInterno = useRef<HTMLCanvasElement | null>(null);

  // ── red ──
  const [modelo, setModelo] = useState<EstadoModelo>({ estado: "cargando", progreso: 0, etapa: "Preparando" });
  const clasificadorRef = useRef<Clasificador | null>(null);
  const [entrada, setEntradaEstado] = useState<Entrada>("red");
  const entradaRef = useRef<Entrada>("red");
  const [escena, setEscenaEstado] = useState<Escena>("vacio");
  const escenaRef = useRef<Escena>("vacio");
  const [atorar, setAtorarEstado] = useState(false);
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
  /** Última lectura, para animaciones que corren fuera de React. */
  const probsRef = useRef<Probabilidades | null>(null);
  const [ms, setMs] = useState<number | null>(null);
  /** Parecido del último cuadro con las fotos de la placa vacía (null sin red o sin referencias). */
  const [vacio, setVacio] = useState<InfoVacio | null>(null);
  const [cuadrosPorSegundo, setCuadrosPorSegundo] = useState<number | null>(null);
  /** «Aprender placa vacía»: null en reposo, o cuántos cuadros lleva. */
  const [aprendiendo, setAprendiendo] = useState<number | null>(null);
  const [aprendidas, setAprendidas] = useState(0);
  /** Últimas lecturas, de la más vieja a la más nueva. */
  const [serie, setSerie] = useState<Probabilidades[]>([]);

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

  // ── carga del modelo ──
  useEffect(() => {
    let vivo = true;
    cargarModelo((progreso, etapa) => {
      if (vivo) setModelo({ estado: "cargando", progreso, etapa });
    })
      .then((c) => {
        if (!vivo) return;
        clasificadorRef.current = c;
        setAprendidas(c.aprendidas);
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
      // Sacudir solo lo mueve sobre la placa: cae con la inclinación que sigue.
      if (entradaRef.current === "simulada" && (letra === "O" || letra === "I") && !atorarRef.current) {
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
    let previo: number | null = null;
    let periodo: number | null = null;
    const decisor = decisorRef.current;
    const vuelta = async () => {
      const t0 = performance.now();
      const video = videoRef.current;
      const vista = vistaRef.current ?? (lienzoInterno.current ??= document.createElement("canvas"));
      let p: Probabilidades | null = null;
      let latencia: number | null = null;
      let infoVacio: InfoVacio | null = null;
      try {
        if (entradaRef.current === "red") {
          const c = clasificadorRef.current;
          if (c && video && dibujarRecorte(video, leerRecorte(), vista, c.tamEntrada)) {
            const r = await c.clasificar(vista);
            p = r.probs;
            latencia = r.ms;
            infoVacio = r.vacio;
          }
        } else {
          if (video) dibujarRecorte(video, leerRecorte(), vista, TAMANO_ENTRADA);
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
      if (p) {
        probsRef.current = p;
        setProbs(p);
        setSerie((s) => [...s.slice(-(LECTURAS_EN_SERIE - 1)), p as Probabilidades]);
        // Cuadros por segundo reales (promedio móvil del periodo entre lecturas)
        if (previo != null) {
          const dt = ahora - previo;
          periodo = periodo == null ? dt : periodo * 0.8 + dt * 0.2;
          setCuadrosPorSegundo(1000 / periodo);
        }
        previo = ahora;
      } else {
        previo = null;
      }
      setMs(latencia);
      setVacio(infoVacio);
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
  const setEntrada = useCallback(
    (v: Entrada) => {
      entradaRef.current = v;
      setEntradaEstado(v);
      probsRef.current = null;
      setProbs(null);
      setSerie([]);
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
    },
    [ejecutar, refrescar],
  );

  const setEscena = useCallback((v: Escena) => {
    escenaRef.current = v;
    setEscenaEstado(v);
  }, []);

  const setAtorar = useCallback((v: boolean) => {
    atorarRef.current = v;
    setAtorarEstado(v);
  }, []);

  const setSimulador = useCallback(
    (v: boolean) => {
      SIMULADOR.escribir(v);
      reiniciarCiclo();
      anotar("←", v ? "(placa simulada)" : "(Arduino real)");
    },
    [anotar, reiniciarCiclo],
  );

  const setAuto = useCallback(
    (v: boolean) => {
      AUTOMATICO.escribir(v);
      reiniciarCiclo();
    },
    [reiniciarCiclo],
  );

  const conectar = useCallback(async () => {
    try {
      await serialRef.current?.conectar();
    } catch (e) {
      setConexion("error");
      setDetalle((e as Error).message);
    }
  }, []);

  const desconectar = useCallback(() => void serialRef.current?.desconectar(), []);
  const setUmbral = useCallback((u: number) => UMBRAL.escribir(u), []);
  const marcarReal = useCallback((id: number, real: Real | undefined) => {
    HISTORIAL.escribir((prev) => prev.map((f) => (f.id === id ? { ...f, real } : f)));
  }, []);
  const borrarHistorial = useCallback(() => HISTORIAL.escribir([]), []);
  const descargarCSV = useCallback(() => {
    descargarArchivo(`wi-jean-historial-${sello()}.csv`, aCSV(HISTORIAL.leer()), "text/csv;charset=utf-8");
  }, []);

  const cicloOcupado = inst.estado === "decidir" || inst.estado === "mover" || inst.estado === "verificar";
  const tamEntrada = modelo.estado === "listo" ? modelo.clasificador.tamEntrada : TAMANO_ENTRADA;

  /**
   * Con la placa vacía en el bote: toma 10 cuadros (uno cada 200 ms) con el mismo
   * recorte que la demo y los suma a las referencias de «vacío». Así coinciden con la
   * cámara y la luz de este momento, aunque la cámara se haya movido.
   */
  const aprenderVacio = useCallback(async () => {
    const c = clasificadorRef.current;
    const video = videoRef.current;
    if (!c || !video || aprendiendo != null) return;
    const cuadros: HTMLCanvasElement[] = [];
    setAprendiendo(0);
    for (let i = 0; i < 10; i++) {
      const lienzo = document.createElement("canvas");
      if (dibujarRecorte(video, leerRecorte(), lienzo, c.tamEntrada)) cuadros.push(lienzo);
      setAprendiendo(cuadros.length);
      await new Promise((r) => setTimeout(r, 200));
    }
    try {
      setAprendidas(await c.aprenderVacio(cuadros));
    } finally {
      setAprendiendo(null);
    }
  }, [aprendiendo, leerRecorte]);

  /** Borra lo aprendido en este navegador y recarga para volver a las fotos del sitio. */
  const olvidarVacio = useCallback(() => {
    olvidarAprendidas();
    location.reload();
  }, []);

  return {
    // cámara
    videoRef,
    vistaRef,
    camara,
    recorte,
    setRecorte,
    tamEntrada,
    // red
    modelo,
    entrada,
    setEntrada,
    escena,
    setEscena,
    atorar,
    setAtorar,
    // lectura en vivo
    aprenderVacio,
    olvidarVacio,
    aprendiendo,
    aprendidas,
    inst,
    probs,
    probsRef,
    serie,
    ms,
    vacio,
    cuadrosPorSegundo,
    cicloOcupado,
    reiniciarCiclo,
    // ajustes
    umbral,
    setUmbral,
    auto,
    setAuto,
    // Arduino
    soportaSerial,
    simulador,
    setSimulador,
    conexion,
    detalle,
    consola,
    conectar,
    desconectar,
    enviarLetra,
    placaRef,
    // historial
    filas,
    marcarReal,
    borrarHistorial,
    descargarCSV,
  };
}

export type Demo = ReturnType<typeof useDemo>;
