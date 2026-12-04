"use client";

import { DownloadSimple, Trash } from "@phosphor-icons/react/ssr";
import { RELLENO } from "@/lib/clases";
import { contar, horaCorta, umbralSugerido, type FilaHistorial, type Real } from "@/lib/historial";
import { Boton, Marca, cx } from "../ui";
import { NOMBRE_TITULO } from "./decision";

const RESULTADO: Record<FilaHistorial["resultado"], string> = {
  "en curso": "En curso",
  ok: "Cayó bien",
  atorado: "Atorado",
  cancelado: "Cancelado",
};

const COLUMNAS = "md:grid-cols-[5.5rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_9rem]";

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
    { t: "Objetos clasificados", v: c.total },
    { t: "A orgánico", v: c.organico, m: RELLENO.organico },
    { t: "A inorgánico", v: c.inorganico, m: RELLENO.inorganico },
    { t: "Decididos por duda", v: c.dudas },
    { t: "Atorados", v: c.atorados },
  ];

  return (
    <div className="min-w-0 space-y-5">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3 lg:grid-cols-5">
        {contadores.map((k, i) => (
          <div key={k.t} className={cx("bg-surface px-4 py-3", i === 0 && "col-span-2 sm:col-span-1")}>
            <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-soft">
              {k.m && <Marca relleno={k.m} />}
              {k.t}
            </dt>
            <dd className="mt-0.5 text-2xl font-semibold tracking-tight text-ink tabular-nums">{k.v}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap items-center gap-3">
        <Boton tamano="sm" onClick={descargarCSV} disabled={!filas.length}>
          <DownloadSimple size={16} weight="bold" aria-hidden="true" />
          Descargar CSV
        </Boton>
        <Boton
          tamano="sm"
          variante="fantasma"
          onClick={() => {
            if (confirm("¿Borrar todo el historial guardado en este navegador?")) borrar();
          }}
          disabled={!filas.length}
        >
          <Trash size={16} weight="bold" aria-hidden="true" />
          Borrar historial
        </Boton>
        <div className="flex min-w-0 flex-1 basis-64 flex-wrap items-center justify-end gap-x-3 gap-y-2 text-sm">
          <span className="text-ink-soft">
            Umbral recomendado{" "}
            <span className="font-mono font-semibold text-ink tabular-nums">{sug.umbral != null ? sug.umbral.toFixed(2) : "--"}</span>
            {sug.umbral == null && (
              <span className="text-ink-faint"> · necesita 5 inorgánicos marcados ({sug.inorganicas}/5)</span>
            )}
          </span>
          {sug.umbral != null && sug.umbral !== umbral && (
            <Boton tamano="sm" variante="primario" onClick={() => aplicarUmbral(sug.umbral!)}>
              Aplicar {sug.umbral.toFixed(2)}
            </Boton>
          )}
        </div>
      </div>

      <div className="desplazable max-h-[28rem] min-w-0 overflow-y-auto rounded-xl border border-line">
        {filas.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-ink-soft">Todavía no hay objetos clasificados.</p>
        ) : (
          <table className="w-full text-sm">
            <caption className="sr-only">Historial de objetos clasificados</caption>
            <thead className={cx("sticky top-0 z-10 hidden border-b border-line bg-canvas md:grid", COLUMNAS, "gap-3 px-4 py-2.5")}>
              <tr className="contents text-left text-xs font-medium text-ink-soft">
                <th scope="col" className="font-medium">Hora</th>
                <th scope="col" className="font-medium">La red vio</th>
                <th scope="col" className="font-medium">Destino</th>
                <th scope="col" className="font-medium">Resultado</th>
                <th scope="col" className="font-medium">Clase real</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filas
                .slice()
                .reverse()
                .map((f) => (
                  <tr key={f.id} className={cx("grid grid-cols-2 items-center gap-x-3 gap-y-2 px-4 py-3", COLUMNAS)}>
                    <td className="font-mono text-xs text-ink-soft tabular-nums">{horaCorta(f.hora)}</td>
                    <td className="text-right text-ink md:text-left">
                      {NOMBRE_TITULO[f.clase]}{" "}
                      <span className="font-mono text-xs text-ink-soft tabular-nums">{Math.round(f.confianza * 100)} %</span>
                    </td>
                    <td>
                      <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                        <Marca relleno={RELLENO[f.decision]} />
                        {NOMBRE_TITULO[f.decision]}
                        {f.duda && <span className="rounded-full bg-warn/25 px-1.5 text-xs font-medium text-warn-ink">duda</span>}
                      </span>
                    </td>
                    <td className={cx("text-right text-xs md:text-left", f.resultado === "atorado" ? "font-semibold text-warn-ink" : "text-ink-soft")}>
                      {RESULTADO[f.resultado]}
                      {f.reintentos ? ` · ${f.reintentos} ${f.reintentos === 1 ? "reintento" : "reintentos"}` : ""}
                      {f.sinFin ? " · sin FIN" : ""}
                    </td>
                    <td className="col-span-2 md:col-span-1">
                      <span className="flex gap-1" role="group" aria-label={`Clase real del objeto de las ${horaCorta(f.hora)}`}>
                        {(["organico", "inorganico"] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            aria-pressed={f.real === r}
                            onClick={() => marcarReal(f.id, f.real === r ? undefined : r)}
                            className="boton h-7 flex-1 border border-line px-2.5 text-xs text-ink-soft hover:bg-sunken aria-pressed:border-accent/50 aria-pressed:bg-accent/12 aria-pressed:text-accent-ink md:flex-none"
                          >
                            {NOMBRE_TITULO[r]}
                          </button>
                        ))}
                      </span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

