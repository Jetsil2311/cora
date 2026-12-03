/**
 * serial.ts · Web Serial al Arduino.
 *
 * Protocolo de una letra a 115200 baudios:
 *   O → inclina a orgánico, sostiene 1.5 s y regresa → FIN
 *   I → igual hacia inorgánico                       → FIN
 *   S → sacude la placa tres veces                   → FIN
 *   C → centra la placa                              → FIN
 *   P → prueba la conexión                           → LISTO
 * Solo funciona en Chrome o Edge, en HTTPS o en localhost.
 */
import type { Letra } from "./decision";

export type EstadoConexion = "desconectado" | "conectando" | "conectado" | "error";

export const BAUDIOS = 115200;

export function serialSoportado(): boolean {
  return typeof navigator !== "undefined" && "serial" in navigator;
}

export class ArduinoSerial {
  private puerto: SerialPort | null = null;
  private escritor: WritableStreamDefaultWriter<Uint8Array> | null = null;
  private lector: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private bucle: Promise<void> | null = null;
  private esperas: { texto: string; resolver: (ok: boolean) => void }[] = [];
  private cerrando = false;

  alLinea: (linea: string) => void = () => {};
  alEstado: (estado: EstadoConexion, detalle?: string) => void = () => {};

  get conectado(): boolean {
    return !!this.escritor;
  }

  /** Es el puerto que tenemos abierto (para el evento «disconnect» de navigator.serial). */
  esPuerto(p: SerialPort): boolean {
    return this.puerto === p;
  }

  /** Pide un puerto al usuario. Debe llamarse desde un clic. */
  async conectar(): Promise<void> {
    if (!serialSoportado()) throw new Error("Este navegador no tiene Web Serial.");
    let puerto: SerialPort;
    try {
      puerto = await navigator.serial.requestPort();
    } catch {
      this.alEstado("desconectado", "No se eligió ningún puerto.");
      return;
    }
    await this.abrir(puerto);
  }

  /** Reabre un puerto que el usuario ya autorizó antes (no requiere clic). */
  async reconectarPrevio(): Promise<boolean> {
    if (!serialSoportado() || this.conectado) return false;
    const puertos = await navigator.serial.getPorts();
    if (!puertos.length) return false;
    await this.abrir(puertos[0]);
    return this.conectado;
  }

  private async abrir(puerto: SerialPort): Promise<void> {
    await this.desconectar(true);
    this.alEstado("conectando");
    try {
      await puerto.open({ baudRate: BAUDIOS });
    } catch (e) {
      const msg = (e as Error).message ?? "";
      this.alEstado(
        "error",
        /already open/i.test(msg)
          ? "El puerto ya está abierto en otra pestaña o en el monitor serie del Arduino IDE."
          : "No se pudo abrir el puerto. Revisa el cable USB.",
      );
      return;
    }
    this.puerto = puerto;
    this.cerrando = false;
    this.escritor = puerto.writable!.getWriter();
    this.bucle = this.leer(puerto);

    // El Uno se reinicia al abrir el puerto y saluda con LISTO. Si no saluda, se le pregunta con P.
    let listo = await this.esperarLinea("LISTO", 2500);
    if (!listo && this.conectado) {
      await this.enviar("P");
      listo = await this.esperarLinea("LISTO", 1500);
    }
    if (!this.conectado) return;
    this.alEstado("conectado", listo ? "El Arduino respondió LISTO." : "Puerto abierto, pero el Arduino no respondió LISTO.");
  }

  private async leer(puerto: SerialPort): Promise<void> {
    const decodificador = new TextDecoder();
    let pendiente = "";
    while (puerto.readable && !this.cerrando) {
      this.lector = puerto.readable.getReader();
      try {
        for (;;) {
          const { value, done } = await this.lector.read();
          if (done) break;
          pendiente += decodificador.decode(value, { stream: true });
          let i: number;
          while ((i = pendiente.indexOf("\n")) >= 0) {
            const linea = pendiente.slice(0, i).trim();
            pendiente = pendiente.slice(i + 1);
            if (linea) this.recibir(linea);
          }
        }
      } catch {
        // Error del dispositivo (cable desconectado, reinicio): se cierra abajo.
        break;
      } finally {
        this.lector?.releaseLock();
        this.lector = null;
      }
    }
    if (!this.cerrando) {
      await this.desconectar(true);
      this.alEstado("desconectado", "Se perdió la conexión con el Arduino.");
    }
  }

  private recibir(linea: string) {
    const quedan: typeof this.esperas = [];
    for (const e of this.esperas) {
      if (linea === e.texto) e.resolver(true);
      else quedan.push(e);
    }
    this.esperas = quedan;
    this.alLinea(linea);
  }

  esperarLinea(texto: string, ms: number): Promise<boolean> {
    return new Promise((resolver) => {
      const entrada = { texto, resolver };
      this.esperas.push(entrada);
      setTimeout(() => {
        if (this.esperas.includes(entrada)) {
          this.esperas = this.esperas.filter((e) => e !== entrada);
          resolver(false);
        }
      }, ms);
    });
  }

  async enviar(letra: Letra): Promise<boolean> {
    if (!this.escritor) return false;
    try {
      await this.escritor.write(new TextEncoder().encode(letra));
      return true;
    } catch {
      return false;
    }
  }

  async desconectar(silencioso = false): Promise<void> {
    this.cerrando = true;
    const puerto = this.puerto;
    try {
      await this.lector?.cancel();
    } catch {
      /* ignora */
    }
    try {
      this.escritor?.releaseLock();
    } catch {
      /* ignora */
    }
    this.escritor = null;
    try {
      await this.bucle;
    } catch {
      /* ignora */
    }
    this.bucle = null;
    try {
      await puerto?.close();
    } catch {
      /* ignora */
    }
    this.puerto = null;
    this.esperas.forEach((e) => e.resolver(false));
    this.esperas = [];
    if (!silencioso) this.alEstado("desconectado");
  }
}
