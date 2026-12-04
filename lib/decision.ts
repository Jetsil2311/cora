/**
 * decision.ts · máquina de estados de la demostración.
 *
 * Es código puro: no usa temporizadores ni el DOM. Se alimenta con eventos
 * (cuadros con probabilidades, «FIN» del Arduino y ticks de reloj) y devuelve
 * acciones (mandar una letra, registrar una fila). Así se prueba sola y el
 * mismo código sirve con el Arduino real o con el simulador.
 *
 * Reglas (planificación, sección 08):
 *  1 · Espera: ~5 inferencias por segundo; la placa está vacía si «vacío» ≥ 0.80.
 *  2 · Detectado: una clase distinta de vacío en 3 cuadros seguidos.
 *  3 · Estabilizar: 6 cuadros seguidos con la misma clase y promedio ≥ 0.80. Máximo 4 s.
 *  4 · Decidir: orgánico solo si su promedio llega al umbral; si no, inorgánico
 *      y la pantalla marca «DUDA». Ante la duda, siempre inorgánico.
 *  5 · Mover: manda O o I y espera FIN (máximo 4 s).
 *  6 · Verificar vacío: 0.5 s después, «vacío» ≥ 0.80 en 3 cuadros. Si no,
 *      reintento (máximo 2): S para despegarlo y, al recibir FIN, otra vez O o I
 *      hacia el mismo lado para que caiga. Sacudir solo lo mueve sobre la placa.
 *      Tras el último reintento sin éxito, «OBJETO ATORADO».
 *  7 · Registro: hora, clase, confianza y decisión.
 */
import { argmax, type Clase, type Probabilidades } from "./clases";

export type Estado =
  | "cargar"
  | "espera"
  | "detectado"
  | "estabilizar"
  | "decidir"
  | "mover"
  | "verificar"
  | "atorado";

/** Los siete estados del ciclo, en orden. «Atorado» es la falla aparte. */
export const ESTADOS_CICLO: readonly { id: Estado; nombre: string }[] = [
  { id: "cargar", nombre: "Cargar" },
  { id: "espera", nombre: "Espera" },
  { id: "detectado", nombre: "Detectado" },
  { id: "estabilizar", nombre: "Estabilizar" },
  { id: "decidir", nombre: "Decidir" },
  { id: "mover", nombre: "Mover" },
  { id: "verificar", nombre: "Verificar vacío" },
];

export type Letra = "O" | "I" | "S" | "C" | "P";

export interface ConfigDecision {
  umbralOrganico: number;
  umbralVacio: number;
  cuadrosDetectado: number;
  cuadrosEstables: number;
  confianzaEstable: number;
  maxEstabilizarMs: number;
  maxFinMs: number;
  esperaVerificarMs: number;
  ventanaVerificarMs: number;
  cuadrosVacioVerificar: number;
  maxReintentos: number;
}

export const CONFIG_INICIAL: ConfigDecision = {
  umbralOrganico: 0.8,
  umbralVacio: 0.8,
  cuadrosDetectado: 3,
  cuadrosEstables: 6,
  confianzaEstable: 0.8,
  maxEstabilizarMs: 4000,
  maxFinMs: 4000,
  esperaVerificarMs: 500,
  ventanaVerificarMs: 2000,
  cuadrosVacioVerificar: 3,
  maxReintentos: 2,
};

export type Resultado = "en curso" | "ok" | "atorado" | "cancelado";
export type Decision = "organico" | "inorganico";

export interface Fila {
  id: number;
  /** Hora de la decisión (ms desde epoch). */
  hora: number;
  /** Clase que vio la red (la de mayor promedio en la ventana). */
  clase: Clase;
  /** Promedio de la probabilidad de esa clase. */
  confianza: number;
  /** Promedio de la probabilidad de orgánico, para ajustar el umbral después. */
  probOrganico: number;
  decision: Decision;
  duda: boolean;
  /** Se decidió por tiempo (4 s) sin llegar a estabilizar. */
  forzado: boolean;
  reintentos: number;
  resultado: Resultado;
  /** El Arduino no respondió FIN a tiempo. */
  sinFin: boolean;
  umbral: number;
}

export type Accion = { tipo: "enviar"; letra: Letra } | { tipo: "fila"; fila: Fila };

export type Evento =
  | { tipo: "cuadro"; probs: Probabilidades; t: number }
  | { tipo: "fin"; t: number }
  | { tipo: "tick"; t: number };

export interface Instantanea {
  estado: Estado;
  desde: number;
  progreso: number;
  mensaje: string;
  decision: { clase: Decision; duda: boolean; confianza: number } | null;
  reintentos: number;
  /** Reintento, fase 1: sacudiendo la placa (S). */
  sacudiendo: boolean;
  /** Reintento, fase 2: inclinando otra vez hacia el lado decidido. */
  reinclinando: boolean;
}

const promedio = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export class Decisor {
  config: ConfigDecision;
  private estado: Estado = "cargar";
  private desde = 0;
  private cuenta = 0;
  private cuentaVacio = 0;
  private ventana: Probabilidades[] = [];
  private fila: Fila | null = null;
  private reintentos = 0;
  private sacudiendo = false;
  private reinclinando = false;
  private siguienteId: number;
  private ultimaDecision: Instantanea["decision"] = null;

  constructor(config: Partial<ConfigDecision> = {}, primerId = 1) {
    this.config = { ...CONFIG_INICIAL, ...config };
    this.siguienteId = primerId;
  }

  get estadoActual(): Estado {
    return this.estado;
  }

  /** Continúa la numeración de filas (por ejemplo, tras leer el historial guardado). */
  continuarDesde(ultimoId: number): void {
    this.siguienteId = Math.max(this.siguienteId, ultimoId + 1);
  }

  /** El modelo (o la entrada simulada) está listo: de Cargar a Espera. */
  listo(t: number): void {
    if (this.estado === "cargar") this.ir("espera", t);
  }

  /** Vuelve a Cargar (por ejemplo, si se descarga el modelo). */
  descargar(t: number): Accion[] {
    const acciones = this.cancelar();
    this.ir("cargar", t);
    return acciones;
  }

  /** Vuelve a Espera desde cualquier estado. Cancela el ciclo en curso. */
  reiniciar(t: number): Accion[] {
    const acciones = this.cancelar();
    if (this.estado !== "cargar") this.ir("espera", t);
    return acciones;
  }

  paso(ev: Evento): Accion[] {
    const acciones: Accion[] = [];
    const { t } = ev;
    const c = this.config;

    switch (this.estado) {
      case "cargar":
        break;

      case "espera":
        if (ev.tipo === "cuadro" && argmax(ev.probs) !== "vacio") {
          this.ir("detectado", t);
          this.cuenta = 1;
          if (this.cuenta >= c.cuadrosDetectado) this.irEstabilizar(t);
        }
        break;

      case "detectado":
        if (ev.tipo !== "cuadro") break;
        if (argmax(ev.probs) !== "vacio") {
          this.cuenta++;
          if (this.cuenta >= c.cuadrosDetectado) this.irEstabilizar(t);
        } else {
          this.ir("espera", t);
        }
        break;

      case "estabilizar": {
        if (ev.tipo === "cuadro") {
          this.ventana.push(ev.probs);
          if (this.ventana.length > c.cuadrosEstables) this.ventana.shift();

          // ¿Retiraron el objeto? Vuelve a Espera.
          this.cuentaVacio = ev.probs[2] >= c.umbralVacio ? this.cuentaVacio + 1 : 0;
          if (this.cuentaVacio >= c.cuadrosVacioVerificar) {
            this.ir("espera", t);
            break;
          }

          if (this.ventana.length >= c.cuadrosEstables) {
            const clases = this.ventana.map(argmax);
            const misma = clases.every((k) => k === clases[0]) && clases[0] !== "vacio";
            if (misma) {
              const i = clases[0] === "organico" ? 0 : 1;
              const prom = promedio(this.ventana.map((p) => p[i]));
              if (prom >= c.confianzaEstable) {
                acciones.push(...this.decidir(t, false));
                break;
              }
            }
          }
        }
        if (t - this.desde >= c.maxEstabilizarMs) {
          // Si en promedio la placa quedó vacía, no hay nada que mover.
          const promVacio = promedio(this.ventana.map((p) => p[2]));
          const promOrg = promedio(this.ventana.map((p) => p[0]));
          const promInorg = promedio(this.ventana.map((p) => p[1]));
          if (this.ventana.length === 0 || promVacio >= Math.max(promOrg, promInorg)) {
            this.ir("espera", t);
          } else {
            acciones.push(...this.decidir(t, true));
          }
        }
        break;
      }

      case "decidir":
        // La decisión se muestra un instante (hasta el siguiente cuadro) y se manda la letra.
        if (ev.tipo !== "fin" && this.fila) {
          acciones.push({ tipo: "enviar", letra: this.letraDecidida() });
          this.sacudiendo = false;
          this.reinclinando = false;
          this.ir("mover", t);
        }
        break;

      case "mover": {
        const sinRespuesta = ev.tipo !== "fin" && t - this.desde >= c.maxFinMs;
        if (ev.tipo !== "fin" && !sinRespuesta) break;
        if (sinRespuesta && this.fila) {
          this.fila = { ...this.fila, sinFin: true };
          acciones.push({ tipo: "fila", fila: this.fila });
        }
        if (this.sacudiendo) {
          // Terminó la sacudida: se inclina otra vez hacia el mismo lado para que caiga.
          acciones.push({ tipo: "enviar", letra: this.letraDecidida() });
          this.sacudiendo = false;
          this.reinclinando = true;
          this.ir("mover", t);
        } else {
          this.reinclinando = false;
          this.ir("verificar", t);
          this.cuentaVacio = 0;
        }
        break;
      }

      case "verificar": {
        const transcurrido = t - this.desde;
        if (transcurrido < c.esperaVerificarMs) break;
        if (ev.tipo === "cuadro") {
          this.cuentaVacio = ev.probs[2] >= c.umbralVacio ? this.cuentaVacio + 1 : 0;
          if (this.cuentaVacio >= c.cuadrosVacioVerificar) {
            acciones.push(...this.cerrar("ok"));
            this.ir("espera", t);
            break;
          }
        }
        if (transcurrido >= c.esperaVerificarMs + c.ventanaVerificarMs) {
          if (this.reintentos < c.maxReintentos) {
            this.reintentos++;
            if (this.fila) {
              this.fila = { ...this.fila, reintentos: this.reintentos };
              acciones.push({ tipo: "fila", fila: this.fila });
            }
            acciones.push({ tipo: "enviar", letra: "S" });
            this.sacudiendo = true;
            this.reinclinando = false;
            this.ir("mover", t);
          } else {
            acciones.push(...this.cerrar("atorado"));
            this.ir("atorado", t);
          }
        }
        break;
      }

      case "atorado":
        if (ev.tipo === "cuadro") {
          this.cuentaVacio = ev.probs[2] >= c.umbralVacio ? this.cuentaVacio + 1 : 0;
          if (this.cuentaVacio >= c.cuadrosVacioVerificar) this.ir("espera", t);
        }
        break;
    }
    return acciones;
  }

  instantanea(): Instantanea {
    const c = this.config;
    let progreso = 0;
    let mensaje = "";
    switch (this.estado) {
      case "cargar":
        mensaje = "Cargando la red…";
        break;
      case "espera":
        mensaje = "Placa vacía. Esperando un objeto.";
        break;
      case "detectado":
        progreso = this.cuenta / c.cuadrosDetectado;
        mensaje = `Objeto detectado · ${this.cuenta}/${c.cuadrosDetectado} cuadros`;
        break;
      case "estabilizar": {
        const racha = this.racha();
        progreso = racha / c.cuadrosEstables;
        mensaje = `Estabilizando · ${racha}/${c.cuadrosEstables} cuadros iguales`;
        break;
      }
      case "decidir":
        progreso = 1;
        mensaje = "Decidiendo…";
        break;
      case "mover":
        mensaje = this.sacudiendo
          ? `Sacudiendo la placa para soltarlo · reintento ${this.reintentos}/${c.maxReintentos}`
          : this.reinclinando
            ? `Inclinando otra vez hacia ${this.letraDecidida() === "O" ? "orgánico" : "inorgánico"} · reintento ${this.reintentos}/${c.maxReintentos}`
            : "Moviendo la placa · esperando FIN";
        break;
      case "verificar":
        progreso = this.cuentaVacio / c.cuadrosVacioVerificar;
        mensaje = "Verificando que la placa quedó vacía";
        break;
      case "atorado":
        progreso = this.cuentaVacio / c.cuadrosVacioVerificar;
        mensaje = "Objeto atorado. Retíralo con la mano y la demo vuelve a Espera.";
        break;
    }
    return {
      estado: this.estado,
      desde: this.desde,
      progreso,
      mensaje,
      decision: this.ultimaDecision,
      reintentos: this.reintentos,
      sacudiendo: this.sacudiendo,
      reinclinando: this.reinclinando,
    };
  }

  // ───────────── internos ─────────────

  private ir(estado: Estado, t: number) {
    this.estado = estado;
    this.desde = t;
    if (estado === "espera" || estado === "cargar") {
      this.cuenta = 0;
      this.cuentaVacio = 0;
      this.ventana = [];
      this.fila = null;
      this.reintentos = 0;
      this.sacudiendo = false;
      this.reinclinando = false;
    }
  }

  /** Letra del lado decidido en el ciclo en curso: O orgánico, I inorgánico. */
  private letraDecidida(): Letra {
    const d = this.fila?.decision ?? this.ultimaDecision?.clase;
    return d === "organico" ? "O" : "I";
  }

  private irEstabilizar(t: number) {
    this.ir("estabilizar", t);
    this.ventana = [];
    this.cuentaVacio = 0;
  }

  /** Cuadros finales seguidos con la misma clase (no vacía). */
  private racha(): number {
    const v = this.ventana;
    if (!v.length) return 0;
    const ultima = argmax(v[v.length - 1]);
    if (ultima === "vacio") return 0;
    let n = 0;
    for (let i = v.length - 1; i >= 0 && argmax(v[i]) === ultima; i--) n++;
    return n;
  }

  private decidir(t: number, forzado: boolean): Accion[] {
    const c = this.config;
    const v = this.ventana;
    const proms: Probabilidades = [
      promedio(v.map((p) => p[0])),
      promedio(v.map((p) => p[1])),
      promedio(v.map((p) => p[2])),
    ];
    const clase = argmax(proms);
    const confianza = proms[clase === "organico" ? 0 : clase === "inorganico" ? 1 : 2];
    const organico = proms[0] >= c.umbralOrganico;
    const decision: Decision = organico ? "organico" : "inorganico";
    // La red dijo inorgánico con claridad: no hay duda. Cualquier otro camino a inorgánico, sí.
    const duda = !organico && !(clase === "inorganico" && !forzado);

    this.fila = {
      id: this.siguienteId++,
      hora: Date.now(),
      clase,
      confianza,
      probOrganico: proms[0],
      decision,
      duda,
      forzado,
      reintentos: 0,
      resultado: "en curso",
      sinFin: false,
      umbral: c.umbralOrganico,
    };
    this.ultimaDecision = { clase: decision, duda, confianza };
    this.reintentos = 0;
    this.estado = "decidir";
    this.desde = t;
    return [{ tipo: "fila", fila: this.fila }];
  }

  private cerrar(resultado: Resultado): Accion[] {
    if (!this.fila) return [];
    this.fila = { ...this.fila, resultado, reintentos: this.reintentos };
    const fila = this.fila;
    this.fila = null;
    return [{ tipo: "fila", fila }];
  }

  private cancelar(): Accion[] {
    if (this.fila && this.fila.resultado === "en curso") return this.cerrar("cancelado");
    return [];
  }
}
