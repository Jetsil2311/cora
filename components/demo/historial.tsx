"use client";

import { NOMBRE, RELLENO } from "@/lib/clases";
import { contar, horaCorta, umbralSugerido, type FilaHistorial, type Real } from "@/lib/historial";
import { Boton, Etiqueta, Marca, cx } from "../ui";

const RESULTADO: Record<FilaHistorial["resultado"], string> = {
  "en curso": "en curso",
  ok: "cayó bien",
  atorado: "atorado",
  cancelado: "cancelado",
};

export function Historial({
  filas,
  marcarReal,
  borrar,
  descargarCSV,
  umbral,
  aplicarUmbral,
}: {
  filas: FilaHistorial[];
  marcarReal: (id: number, real: Real | undefined) => void;
  borrar: () => void;
  descargarCSV: () => void;
  umbral: number;
  aplicarUmbral: (u: number) => void;
}) {
  const c = contar(filas);
  const sug = umbralSugerido(filas);
  const contadores = [
    { t: "Total", v: c.total },
    { t: "Orgánico", v: c.organico },
    { t: "Inorgánico", v: c.inorganico },
    { t: "Dudas", v: c.dudas },
    { t: "Atorados", v: c.atorados },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {contadores.map((k) => (
          <div key={k.t} className="rounded-2xl bg-surface px-4 py-3 shadow-raised">
            <Etiqueta as="span">{k.t}</Etiqueta>
            <p className="text-3xl font-semibold tracking-tight text-ink tabular-nums">{k.v}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Boton tamano="sm" onClick={descargarCSV} disabled={!filas.length}>
          Descargar CSV
        </Boton>
        <Boton
          tamano="sm"
          onClick={() => {
            if (confirm("¿Borrar todo el historial de este navegador?")) borrar();
          }}
          disabled={!filas.length}
        >
          Borrar historial
        </Boton>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 rounded-full bg-surface py-1.5 pr-1.5 pl-4 text-sm shadow-pressed">
          <span className="text-ink-soft">
            Umbral sugerido:{" "}
            <strong className="text-ink tabular-nums">{sug.umbral != null ? sug.umbral.toFixed(2) : "—"}</strong>
            <span className="hidden md:inline">
              {" "}
              · {sug.umbral != null ? `con ${sug.inorganicas} inorgánicos marcados` : "marca qué era cada objeto (mín. 5 inorgánicos)"}
            </span>
          </span>
          {sug.umbral != null && sug.umbral !== umbral && (
            <Boton tamano="sm" className="ml-auto" onClick={() => aplicarUmbral(sug.umbral!)}>
              Aplicar
            </Boton>
          )}
        </div>
      </div>

      <div className="neu-scroll max-h-[26rem] overflow-y-auto rounded-[1.75rem] bg-surface p-3 shadow-well sm:p-4">
        {filas.length === 0 ? (
          <p className="px-3 py-8 text-center text-ink-soft">
            Aún no hay ciclos. Cada objeto que la demo clasifica aparece aquí con su hora, clase, confianza y decisión.
          </p>
        ) : (
          <ul className="space-y-2.5">
            <li className="hidden grid-cols-[5.5rem_1fr_9.5rem_6.5rem_7.5rem] gap-3 px-4 text-[0.65rem] font-semibold tracking-[0.16em] text-ink-soft uppercase md:grid">
              <span>Hora</span>
              <span>La red vio</span>
              <span>Decisión</span>
              <span>Resultado</span>
              <span>Era en realidad</span>
            </li>
            {filas
              .slice()
              .reverse()
              .map((f) => (
                <li
                  key={f.id}
                  className="grid grid-cols-2 bg-surface shadow-raised-sm items-center gap-x-3 gap-y-2 rounded-3xl px-4 py-2.5 text-sm md:grid-cols-[5.5rem_1fr_9.5rem_6.5rem_7.5rem] md:rounded-full"
                >
                  <span className="font-mono text-xs text-ink-soft tabular-nums">{horaCorta(f.hora)}</span>
                  <span className="text-ink">
                    {NOMBRE[f.clase]} <span className="text-ink-soft tabular-nums">· {Math.round(f.confianza * 100)} %</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                    <Marca relleno={RELLENO[f.decision]} />
                    {NOMBRE[f.decision]}
                    {f.duda ? " · duda" : ""}
                  </span>
                  <span
                    className={cx(
                      "inline-flex items-center gap-1.5 text-xs",
                      f.resultado === "atorado" ? "font-semibold text-ink" : "text-ink-soft",
                    )}
                  >
                    {f.resultado === "atorado" && <Marca relleno="bg-warn" />}
                    {RESULTADO[f.resultado]}
                    {f.reintentos ? ` · ${f.reintentos} sac.` : ""}
                    {f.sinFin ? " · sin FIN" : ""}
                  </span>
                  <span className="col-span-2 flex gap-1 md:col-span-1" role="group" aria-label="Qué era el objeto en realidad">
                    {(["organico", "inorganico"] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        aria-pressed={f.real === r}
                        onClick={() => marcarReal(f.id, f.real === r ? undefined : r)}
                        className="neu-btn rounded-full px-2.5 py-0.5 text-xs font-semibold"
                      >
                        {r === "organico" ? "Org." : "Inorg."}
                      </button>
                    ))}
                  </span>
                </li>
              ))}
          </ul>
        )}
      </div>
    </div>
  );
}
