"use client";

import { Plug, PlugsConnected } from "@phosphor-icons/react/ssr";
import type { Letra } from "@/lib/decision";
import type { EstadoConexion } from "@/lib/serial";
import { CENTRO, INCLINACION } from "@/lib/simulador";
import { Interruptor } from "../controles";
import { Aviso, Boton, Etiqueta, Led, Marca, cx } from "../ui";

const PRUEBAS: { letra: Letra; texto: string }[] = [
  { letra: "O", texto: "Inclinar a orgánico" },
  { letra: "I", texto: "Inclinar a inorgánico" },
  { letra: "S", texto: "Sacudir" },
  { letra: "C", texto: "Centrar" },
  { letra: "P", texto: "Probar conexión" },
];

export const TEXTO_CONEXION: Record<EstadoConexion, string> = {
  desconectado: "Arduino desconectado",
  conectando: "Conectando",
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
  const habilitado = (simulador || conectado) && !ocupado;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-canvas px-4 py-3">
        <div className="min-w-0" aria-live="polite">
          <p className="flex items-center gap-2 text-sm font-medium text-ink">
            <Led
              encendido={simulador || conectado}
              relleno={simulador ? "bg-inorganic" : conexion === "error" ? "bg-warn" : "bg-organic"}
            />
            {simulador ? "Placa simulada en pantalla" : TEXTO_CONEXION[conexion]}
          </p>
          {!simulador && detalle && <p className="mt-0.5 text-xs text-ink-soft">{detalle}</p>}
        </div>
        {!simulador && (
          <Boton
            tamano="sm"
            variante={conectado ? "base" : "primario"}
            onClick={conectado ? desconectar : conectar}
            disabled={!soportado || conexion === "conectando"}
          >
            {conectado ? <PlugsConnected size={16} weight="bold" aria-hidden="true" /> : <Plug size={16} weight="bold" aria-hidden="true" />}
            {conectado ? "Desconectar" : "Conectar Arduino"}
          </Boton>
        )}
      </div>

      {!soportado && !simulador && (
        <Aviso titulo="Sin Web Serial en este navegador">Abre el sitio en Chrome o Edge, o usa la placa simulada.</Aviso>
      )}

      <Interruptor
        activo={simulador}
        alCambiar={setSimulador}
        etiqueta="Usar placa simulada"
        descripcion="Sin Arduino: la placa se mueve en pantalla y responde FIN"
      />

      <fieldset className="min-w-0">
        <legend className="text-sm font-medium text-ink">
          Mover el servo a mano
          {ocupado && <span className="ml-2 text-xs font-normal text-ink-soft">(en pausa durante el ciclo)</span>}
        </legend>
        <div className="mt-3 grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
          {PRUEBAS.map((p) => (
            <Boton
              key={p.letra}
              tamano="sm"
              onClick={() => enviar(p.letra)}
              disabled={!habilitado}
              title={`Envía la letra ${p.letra}`}
              className="justify-start pl-1.5"
            >
              <span className="grid size-6 place-items-center rounded-full bg-sunken font-mono text-xs font-semibold text-ink">{p.letra}</span>
              <span className="truncate">{p.texto}</span>
            </Boton>
          ))}
        </div>
      </fieldset>

      <div className="min-w-0">
        <Etiqueta as="h3" className="text-sm text-ink">
          Monitor serie <span className="font-normal text-ink-soft">({simulador ? "simulado" : "115200 baudios"})</span>
        </Etiqueta>
        <pre className="desplazable mt-2 h-28 overflow-y-auto rounded-xl bg-negro px-4 py-3 font-mono text-xs leading-relaxed text-blanco/80">
          {consola.length === 0
            ? "Sin mensajes"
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
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">{espejo ? "Espejo del servo real" : "Placa simulada"}</p>
        <p className="font-mono text-sm font-medium text-ink tabular-nums">
          {giro > 0 ? "+" : ""}
          {giro}° <span className="text-ink-soft">({angulo}° servo)</span>
        </p>
      </div>
      <div className="relative mt-3 aspect-[16/7] overflow-hidden rounded-xl bg-sunken">
        {/* compartimentos */}
        <div className="absolute inset-x-4 bottom-4 grid h-[36%] grid-cols-2 gap-3">
          {(
            [
              ["Orgánico", "bg-organic", "border-organic/40"],
              ["Inorgánico", "bg-inorganic", "border-inorganic/40"],
            ] as const
          ).map(([nombre, relleno, borde]) => (
            <div
              key={nombre}
              className={cx("flex items-end justify-center gap-1.5 rounded-lg border-2 border-t-0 bg-surface pb-2 text-xs font-medium text-ink", borde)}
            >
              <Marca relleno={relleno} className="mb-0.5" />
              {nombre}
            </div>
          ))}
        </div>
        {/* placa */}
        <div
          className="absolute top-[36%] left-1/2 h-3 w-[66%] will-change-transform"
          style={{ transform: `translate(-50%, -50%) rotate(${giro}deg)` }}
        >
          <div className="h-full w-full rounded-full bg-ink" />
          {objeto && (
            <span
              className={cx(
                "absolute bottom-full left-1/2 -ml-2.5 mb-0.5 size-5 rounded-md bg-accent transition-[opacity,translate] duration-300",
                cayo && (giro < 0 ? "-translate-x-16 translate-y-8 opacity-0" : "translate-x-16 translate-y-8 opacity-0"),
              )}
            />
          )}
        </div>
        {/* eje */}
        <span className="absolute top-[36%] left-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-surface" />
      </div>
    </div>
  );
}
