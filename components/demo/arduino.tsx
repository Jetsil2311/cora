"use client";

import type { Letra } from "@/lib/decision";
import type { EstadoConexion } from "@/lib/serial";
import { CENTRO, INCLINACION } from "@/lib/simulador";
import { Interruptor } from "../controles";
import { Aviso, Boton, Etiqueta, Led, Marca, cx } from "../ui";

const PRUEBAS: { letra: Letra; texto: string }[] = [
  { letra: "O", texto: "Orgánico" },
  { letra: "I", texto: "Inorgánico" },
  { letra: "S", texto: "Sacudir" },
  { letra: "C", texto: "Centrar" },
  { letra: "P", texto: "Probar" },
];

const TEXTO_CONEXION: Record<EstadoConexion, string> = {
  desconectado: "Sin Arduino",
  conectando: "Conectando…",
  conectado: "Arduino conectado",
  error: "Error de conexión",
};

export function PanelArduino({
  soportado,
  conexion,
  detalle,
  simulador,
  setSimulador,
  conectar,
  desconectar,
  enviar,
  consola,
  ocupado,
}: {
  soportado: boolean;
  conexion: EstadoConexion;
  detalle: string | null;
  simulador: boolean;
  setSimulador: (v: boolean) => void;
  conectar: () => void;
  desconectar: () => void;
  enviar: (l: Letra) => void;
  consola: { t: string; dir: "→" | "←"; texto: string }[];
  ocupado: boolean;
}) {
  const conectado = conexion === "conectado";
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Boton
          onClick={conectado ? desconectar : conectar}
          disabled={!soportado || conexion === "conectando"}
          aria-pressed={conectado}
          className="pl-3"
        >
          <Led encendido={conectado} titulo={conectado ? "Conectado" : "Sin conexión"} />
          {conectado ? "Desconectar Arduino" : "Conectar Arduino"}
        </Boton>
        <p className="min-w-0 flex-1 text-sm text-ink-soft" aria-live="polite">
          <span className="font-semibold text-ink">{TEXTO_CONEXION[conexion]}</span>
          {detalle ? ` · ${detalle}` : ""}
        </p>
      </div>

      {!soportado && (
        <Aviso>Este navegador no tiene Web Serial. Usa Chrome o Edge; el modo simulador mantiene la demostración.</Aviso>
      )}

      <div className="px-1">
        <Interruptor
          activo={simulador}
          alCambiar={setSimulador}
          etiqueta="Modo simulador"
          descripcion="La placa se anima en pantalla y responde FIN, sin Arduino."
        />
      </div>

      <div>
        <Etiqueta>Pruebas del servo · una letra por clic</Etiqueta>
        <div className="mt-2 flex flex-wrap gap-3 rounded-3xl bg-surface p-3 shadow-well">
          {PRUEBAS.map((p) => (
            <Boton
              key={p.letra}
              tamano="sm"
              onClick={() => enviar(p.letra)}
              disabled={(!simulador && !conectado) || ocupado}
              title={`Manda «${p.letra}»`}
            >
              <span className="grid size-6 place-items-center rounded-full bg-surface font-mono text-xs text-ink shadow-pressed">{p.letra}</span>
              {p.texto}
            </Boton>
          ))}
        </div>
        {ocupado && <p className="mt-2 text-xs text-ink-soft">Los botones de prueba se pausan mientras el ciclo automático mueve la placa.</p>}
      </div>

      <div>
        <Etiqueta>Consola serie · {simulador ? "simulada" : "115200 baudios"}</Etiqueta>
        <pre className="neu-scroll mt-2 h-24 overflow-y-auto rounded-2xl bg-surface px-4 py-3 font-mono text-xs leading-relaxed text-ink-soft shadow-well">
          {consola.length === 0
            ? "Sin mensajes todavía."
            : consola
                .slice()
                .reverse()
                .map((l) => `${l.t}  ${l.dir} ${l.texto}`)
                .join("\n")}
        </pre>
      </div>
    </div>
  );
}

/** Vista lateral del bote: la placa basculante sobre los dos compartimentos. */
export function PlacaSimulada({ angulo, objeto, espejo }: { angulo: number; objeto: boolean; espejo: boolean }) {
  const giro = angulo - CENTRO; // negativo = hacia orgánico (izquierda)
  const cayo = Math.abs(giro) > INCLINACION * 0.6;
  return (
    <div>
      <div className="flex items-center justify-between">
        <Etiqueta>{espejo ? "Placa · espejo del servo" : "Placa simulada"}</Etiqueta>
        <span className="rounded-full bg-surface px-3 py-1 font-mono text-xs text-ink-soft shadow-pressed tabular-nums">{angulo}°</span>
      </div>
      <div className="relative mt-3 aspect-[16/8] overflow-hidden rounded-[1.75rem] bg-surface shadow-well">
        {/* compartimentos */}
        <div className="absolute inset-x-4 bottom-4 grid h-[38%] grid-cols-2 gap-3">
          <div className="flex items-end justify-center gap-1.5 rounded-2xl bg-surface pb-2 text-xs font-semibold text-ink shadow-pressed">
            <Marca relleno="bg-organic" className="mb-0.5" />
            Orgánico
          </div>
          <div className="flex items-end justify-center gap-1.5 rounded-2xl bg-surface pb-2 text-xs font-semibold text-ink shadow-pressed">
            <Marca relleno="bg-inorganic" className="mb-0.5" />
            Inorgánico
          </div>
        </div>
        {/* placa */}
        <div
          className="absolute top-[38%] left-1/2 h-4 w-[68%] will-change-transform"
          style={{ transform: `translate(-50%, -50%) rotate(${giro}deg)` }}
        >
          <div className="h-full w-full rounded-full bg-surface shadow-raised-sm" />
          {objeto && (
            <span
              className={cx(
                "absolute bottom-full left-1/2 -ml-3 mb-0.5 size-6 rounded-full bg-accent transition-[opacity,translate] duration-300",
                cayo && (giro < 0 ? "-translate-x-16 translate-y-8 opacity-0" : "translate-x-16 translate-y-8 opacity-0"),
              )}
            />
          )}
        </div>
        {/* eje */}
        <span className="absolute top-[38%] left-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-surface shadow-raised-sm" />
      </div>
    </div>
  );
}
