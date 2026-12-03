/**
 * simulador.ts · la placa en pantalla.
 *
 * Reproduce el movimiento de bote.ino (1° cada 8 ms, ±35°, sostiene 1.5 s,
 * sacudida de ±8°). En modo simulador responde FIN igual que el Arduino, así
 * que la demostración entera funciona sin hardware. Con el Arduino conectado
 * sirve de espejo visual del movimiento que se le ordenó.
 */
import type { Letra } from "./decision";

export const CENTRO = 90;
export const INCLINACION = 35;
export const SACUDIDA = 8;
export const SOSTENER_MS = 1500;
export const MS_POR_GRADO = 8;

export class PlacaVirtual {
  angulo = CENTRO;
  /** true: responde FIN/LISTO como el Arduino. false: solo anima. */
  emitir = true;
  alLinea: (linea: string) => void = () => {};
  /** Se llama al terminar cada movimiento, emita o no la respuesta. */
  alTerminar: (letra: Letra) => void = () => {};
  private cola: Promise<void> = Promise.resolve();
  private generacion = 0;
  private oyentes = new Set<() => void>();

  /** Para useSyncExternalStore: solo el dibujo de la placa se vuelve a pintar a 60 fps. */
  suscribir = (fn: () => void) => {
    this.oyentes.add(fn);
    return () => {
      this.oyentes.delete(fn);
    };
  };
  leerAngulo = () => this.angulo;

  private alAngulo(angulo: number) {
    this.angulo = angulo;
    this.oyentes.forEach((fn) => fn());
  }

  enviar(letra: Letra): void {
    const gen = this.generacion;
    this.cola = this.cola.then(() => (gen === this.generacion ? this.ejecutar(letra, gen) : undefined));
  }

  /** Detiene lo que esté haciendo y regresa al centro de golpe. */
  reiniciar(): void {
    this.generacion++;
    this.cola = Promise.resolve();
    this.angulo = CENTRO;
    this.alAngulo(this.angulo);
  }

  private async ejecutar(letra: Letra, gen: number) {
    await this.mover(letra, gen);
    if (gen === this.generacion) this.alTerminar(letra);
  }

  private async mover(letra: Letra, gen: number) {
    switch (letra) {
      case "O":
        await this.inclinar(-1, gen);
        break;
      case "I":
        await this.inclinar(+1, gen);
        break;
      case "S":
        for (let i = 0; i < 3; i++) {
          await this.ir(CENTRO + SACUDIDA, gen);
          await this.ir(CENTRO - SACUDIDA, gen);
        }
        await this.ir(CENTRO, gen);
        this.responder("FIN", gen);
        break;
      case "C":
        await this.ir(CENTRO, gen);
        this.responder("FIN", gen);
        break;
      case "P":
        this.responder("LISTO", gen);
        break;
    }
  }

  private async inclinar(lado: number, gen: number) {
    await this.ir(CENTRO + lado * INCLINACION, gen);
    await esperar(SOSTENER_MS);
    await this.ir(CENTRO, gen);
    this.responder("FIN", gen);
  }

  private responder(linea: string, gen: number) {
    if (this.emitir && gen === this.generacion) this.alLinea(linea);
  }

  /**
   * Igual que ir() del sketch: avanza 1° cada 8 ms, medido con el reloj real.
   * Usa setTimeout y no requestAnimationFrame para que el tiempo total sea el
   * mismo aunque la pestaña quede en segundo plano.
   */
  private ir(destino: number, gen: number): Promise<void> {
    return new Promise((resolver) => {
      let previo = performance.now();
      let resto = 0;
      const cuadro = () => {
        if (gen !== this.generacion) return resolver();
        const ahora = performance.now();
        resto += ahora - previo;
        previo = ahora;
        const pasos = Math.floor(resto / MS_POR_GRADO);
        resto -= pasos * MS_POR_GRADO;
        let a = this.angulo;
        for (let i = 0; i < pasos && a !== destino; i++) a += destino > a ? 1 : -1;
        if (a !== this.angulo) this.alAngulo(a);
        if (a === destino) resolver();
        else setTimeout(cuadro, 16);
      };
      setTimeout(cuadro, 16);
    });
  }
}

const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
