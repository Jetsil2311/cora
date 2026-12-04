import { Brain, ChartBar, Database, Gauge, ShareNetwork, Timer } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import { TiraCifras } from "@/components/cifras-modelo";
import { Aviso, Barra, CabeceraTarjeta, Marca, Placa, cx } from "@/components/ui";
import { CLASES, NOMBRE_MAYUS, RELLENO, type Clase } from "@/lib/clases";
import { cifrasPrincipales, METAS, TARJETA } from "@/lib/tarjeta";
import { MedirLatencia } from "./medir-latencia";

export const metadata: Metadata = {
  title: "Modelo",
  description: "Datos usados, arquitectura, aciertos con objetos nuevos, matriz de confusión y tiempo por foto.",
};

const TITULO: Record<Clase, string> = { organico: "Orgánico", inorganico: "Inorgánico", vacio: "Vacío" };

/**
 * Rampa secuencial de un solo tono (el acento) por opacidad, de claro a oscuro.
 * Se detiene en 70 %: ahí la tinta todavía supera 4.5:1 sobre la celda.
 */
const RAMPA = ["bg-surface", "bg-accent/10", "bg-accent/20", "bg-accent/35", "bg-accent/50", "bg-accent/70"];
function intensidad(f: number) {
  const cortes = [0.05, 0.15, 0.3, 0.5, 0.7];
  const i = cortes.findIndex((c) => f < c);
  return RAMPA[i === -1 ? RAMPA.length - 1 : i];
}

const pct = (x: number | null, dec = 0) => (x == null ? "--" : `${(x * 100).toFixed(dec)} %`);
const ICONO = { size: 18, weight: "bold" } as const;

export default function PaginaModelo() {
  const t = TARJETA;
  const pendiente = t.estado !== "medido";
  const p = t.prueba_objetos_nuevos;
  const d = t.datos;
  const cifras = cifrasPrincipales(t);
  const latencia = cifras[2];

  const filasDatos = CLASES.map((c) => ({
    clase: c,
    publico: d.publico.por_clase[c],
    entrenar: d.propias_entrenar[c],
    probar: d.propias_probar[c],
    objetos: d.objetos[c],
  }));
  const maxPublico = Math.max(...filasDatos.map((f) => f.publico), 1);
  const maxPropias = Math.max(...filasDatos.map((f) => f.entrenar + f.probar), 1);

  const matriz = p.matriz;
  const capas = [
    { t: `Entrada ${t.entrada.alto}×${t.entrada.ancho}×${t.entrada.canales}`, s: "Píxeles de 0 a 255" },
    { t: "Normalización", s: "De −1 a 1, dentro del modelo" },
    { t: `${t.arquitectura.base} · α ${t.arquitectura.alpha}`, s: `Pesos de ${t.arquitectura.pesos}` },
    { t: "Pooling global", s: "Promedio por canal" },
    { t: `Dropout ${t.arquitectura.dropout}`, s: "Solo al entrenar" },
    { t: `Densa de ${t.arquitectura.salidas}`, s: "Softmax: una probabilidad por clase" },
  ];

  const paridad = [
    {
      t: "Diferencia entre Colab y el sitio",
      v: t.paridad.max_diferencia_colab_sitio != null ? t.paridad.max_diferencia_colab_sitio.toFixed(3) : "--",
      m: `≤ ${METAS.diferenciaColabSitio}`,
    },
    { t: "Aciertos con int8 (ESP32)", v: pct(t.paridad.precision_int8, 1), m: "Baja ≤ 3 puntos" },
    { t: "Tamaño TF.js (float16)", v: t.tamano_kb.tfjs != null ? `${t.tamano_kb.tfjs} KB` : "--", m: "~1 MB" },
    { t: "Tamaño TFLite int8", v: t.tamano_kb.tflite_int8 != null ? `${t.tamano_kb.tflite_int8} KB` : "--", m: "< 1 MB" },
  ];

  return (
    <div className="space-y-8 sm:space-y-10">
      <header className="motion-safe:animate-entrar">
        <h1 className="text-3xl leading-[1.1] font-semibold tracking-tight text-ink sm:text-4xl">Modelo</h1>
        <p className="mt-3 max-w-[62ch] text-base text-ink-soft sm:text-lg">
          Cómo está hecha la red y qué tan bien separa. La cifra que cuenta es la de objetos que la red nunca vio.
        </p>
      </header>

      {pendiente && (
        <Aviso titulo="Resultados pendientes">
          Donde dice «Meta» es el objetivo del plan, no un resultado. Las cifras se llenan solas al exportar el modelo.
        </Aviso>
      )}

      <TiraCifras cifras={cifras} />

      <div className="grid gap-5 lg:grid-cols-12">
        {/* ── Resultados ── */}
        <Placa className="lg:col-span-7" aria-labelledby="t-resultados">
          <CabeceraTarjeta
            id="t-resultados"
            icono={<ChartBar {...ICONO} />}
            titulo="Resultados con objetos nuevos"
            detalle={p.fotos ? `${p.fotos} fotos de objetos que la red nunca vio` : "Se llenan al evaluar con las fotos de prueba"}
          />

          <h3 className="mt-6 text-sm font-medium text-ink">Aciertos por clase</h3>
          <ul className="mt-3 space-y-3">
            {CLASES.map((c) => (
              <li key={c} className="grid grid-cols-[6.5rem_minmax(0,1fr)_4rem] items-center gap-3 text-sm">
                <span className="flex items-center gap-2 text-ink">
                  <Marca relleno={RELLENO[c]} />
                  {TITULO[c]}
                </span>
                <Barra valor={p.por_clase[c] ?? 0} relleno={RELLENO[c]} etiqueta={`Aciertos en ${TITULO[c]}`} />
                <span className="text-right font-mono text-ink tabular-nums">{pct(p.por_clase[c])}</span>
              </li>
            ))}
          </ul>

          <h3 className="mt-8 text-sm font-medium text-ink">Matriz de confusión</h3>
          <div className="mt-3 overflow-x-auto desplazable">
            <table className="w-full min-w-[18rem] table-fixed border-separate border-spacing-1 text-center text-sm sm:border-spacing-1.5">
              <caption className="sr-only">Matriz de confusión con objetos nuevos: filas, clase real; columnas, lo que dijo la red</caption>
              <thead>
                <tr>
                  <th scope="col" className="w-[4.5rem] text-left text-[11px] font-normal text-ink-faint sm:w-28 sm:text-xs">
                    Real ↓ · Red →
                  </th>
                  {CLASES.map((c) => (
                    <th key={c} scope="col" className="pb-1 text-xs font-medium text-ink-soft">
                      {TITULO[c]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CLASES.map((real, i) => {
                  const fila = matriz?.[i];
                  const total = fila ? fila.reduce((a, b) => a + b, 0) : 0;
                  return (
                    <tr key={real}>
                      <th scope="row" className="pr-2 text-left text-xs font-medium text-ink-soft">
                        {TITULO[real]}
                      </th>
                      {CLASES.map((pred, j) => {
                        const n = fila?.[j];
                        const f = n != null && total ? n / total : null;
                        return (
                          <td
                            key={pred}
                            title={n != null && f != null ? `Era ${TITULO[real]}, dijo ${TITULO[pred]}: ${n} fotos (${pct(f)})` : undefined}
                            className={cx(
                              "h-16 rounded-xl border border-line font-mono font-semibold text-ink tabular-nums",
                              f == null ? "bg-sunken text-ink-faint" : intensidad(f),
                            )}
                          >
                            {n ?? "--"}
                            {f != null && <span className="block text-[0.7rem] font-normal">{pct(f)}</span>}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {t.validacion.precision != null && (
            <p className="mt-4 text-sm text-ink-soft">Aciertos en validación (no cuentan para la meta): {pct(t.validacion.precision, 1)}</p>
          )}
        </Placa>

        {/* ── Tiempo por foto ── */}
        <Placa className="flex flex-col lg:col-span-5" aria-labelledby="t-tiempo">
          <CabeceraTarjeta id="t-tiempo" icono={<Timer {...ICONO} />} titulo="Tiempo por foto" detalle="Con la red en la GPU del navegador" />
          <dl className="mt-6 grid grid-cols-2 gap-4">
            <div>
              <dt className="text-xs font-medium text-ink-soft">{latencia.medido ? "Mediana medida" : "Meta"}</dt>
              <dd className="mt-1 font-mono text-4xl font-semibold tracking-tight text-ink tabular-nums">
                {latencia.valor}
                <span className="ml-1 text-base font-normal text-ink-soft">ms</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-soft">Equipo de referencia</dt>
              <dd className="mt-2 text-sm text-ink">{t.latencia_ms.equipo ?? "Laptop del stand"}</dd>
            </div>
          </dl>
          <div className="mt-6 border-t border-line pt-5 lg:mt-auto">
            <MedirLatencia />
          </div>
        </Placa>

        {/* ── Datos ── */}
        <Placa className="lg:col-span-6" aria-labelledby="t-datos">
          <CabeceraTarjeta
            id="t-datos"
            icono={<Database {...ICONO} />}
            titulo="Datos de entrenamiento"
            detalle={`${d.publico.nombre} y fotos propias de la placa. ${d.medido ? "Conteos reales." : "Valores del plan."}`}
          />
          <div className="mt-6 space-y-6">
            {filasDatos.map((f) => (
              <div key={f.clase}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <Marca relleno={RELLENO[f.clase]} />
                    {TITULO[f.clase]}
                  </span>
                  <span className="text-xs text-ink-soft">
                    {f.entrenar} para entrenar · {f.probar} para probar
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-[5.5rem_minmax(0,1fr)_4.5rem] items-center gap-x-3 gap-y-2 text-sm">
                  <span className="text-ink-soft">Públicas</span>
                  <Barra valor={f.publico / maxPublico} relleno={RELLENO[f.clase]} etiqueta={`Fotos públicas de ${TITULO[f.clase]}`} />
                  <span className="text-right font-mono text-ink tabular-nums">{f.publico ? `~${f.publico.toLocaleString("es-MX")}` : "--"}</span>
                  <span className="text-ink-soft">Propias</span>
                  <Barra
                    valor={(f.entrenar + f.probar) / maxPropias}
                    relleno={RELLENO[f.clase]}
                    etiqueta={`Fotos propias de ${TITULO[f.clase]}`}
                  />
                  <span className="text-right font-mono text-ink tabular-nums">{f.entrenar + f.probar}</span>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-6 border-t border-line pt-4 text-sm text-ink-soft">
            Se separa por objeto, no por foto: un objeto de prueba nunca aparece en el entrenamiento.
          </p>
        </Placa>

        {/* ── Arquitectura ── */}
        <Placa className="lg:col-span-6" aria-labelledby="t-arq">
          <CabeceraTarjeta
            id="t-arq"
            icono={<Brain {...ICONO} />}
            titulo="Arquitectura"
            detalle={`Transferencia de aprendizaje con ${t.arquitectura.base}`}
          />
          <ol className="mt-6">
            {capas.map((c, i) => (
              <li key={c.t} className="relative flex gap-4 pb-4 last:pb-0">
                {i < capas.length - 1 && <span className="absolute top-7 bottom-0 left-3.5 w-px bg-line-strong" aria-hidden="true" />}
                <span className="grid size-7 shrink-0 place-items-center rounded-full border border-line bg-canvas font-mono text-xs text-ink-soft">
                  {i + 1}
                </span>
                <span className="min-w-0 pt-0.5">
                  <span className="block text-sm font-semibold text-ink">{c.t}</span>
                  <span className="block text-sm text-ink-soft">{c.s}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-5 flex flex-wrap gap-2 pl-11">
            {CLASES.map((c) => (
              <span key={c} className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-xs font-semibold text-ink">
                <Marca relleno={RELLENO[c]} />
                {NOMBRE_MAYUS[c]}
              </span>
            ))}
          </div>
          <dl className="mt-6 grid gap-3 border-t border-line pt-5 sm:grid-cols-2">
            {(["fase1", "fase2"] as const).map((f, i) => (
              <div key={f} className="rounded-xl bg-sunken p-4">
                <dt className="text-xs font-medium text-ink-soft">Fase {i + 1}</dt>
                <dd className="mt-1 text-sm font-semibold text-ink">{t.entrenamiento[f].detalle}</dd>
                <dd className="mt-0.5 font-mono text-xs text-ink-soft">
                  {t.entrenamiento[f].epocas} épocas · tasa {t.entrenamiento[f].tasa}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-ink-soft">
            Aumento de datos: giros, rotación de ±20°, brillo y contraste de ±20 % y zoom de ±15 %.
          </p>
        </Placa>

        {/* ── Paridad ── */}
        <Placa className="lg:col-span-7" aria-labelledby="t-paridad">
          <CabeceraTarjeta
            id="t-paridad"
            icono={<ShareNetwork {...ICONO} />}
            titulo="Una red, tres lugares"
            detalle="La misma red en Colab, en el sitio y en la ESP32"
          />
          <table className="mt-5 w-full text-sm">
            <caption className="sr-only">Comparación entre Colab, el sitio y la ESP32</caption>
            <thead>
              <tr className="text-left text-xs text-ink-soft">
                <th scope="col" className="pb-2 font-medium">
                  Prueba
                </th>
                <th scope="col" className="pb-2 text-right font-medium">
                  Resultado
                </th>
                <th scope="col" className="pb-2 pl-4 text-right font-medium">
                  Meta
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line border-t border-line">
              {paridad.map((r) => (
                <tr key={r.t}>
                  <th scope="row" className="py-3 pr-3 text-left font-medium text-ink">
                    {r.t}
                  </th>
                  <td className="py-3 text-right font-mono text-ink tabular-nums">{r.v}</td>
                  <td className="py-3 pl-4 text-right font-mono text-xs whitespace-nowrap text-ink-soft">{r.m}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Placa>

        {/* ── Límites ── */}
        <Placa className="lg:col-span-5" aria-labelledby="t-limites">
          <CabeceraTarjeta id="t-limites" icono={<Gauge {...ICONO} />} titulo="Lo que no promete" />
          <ul className="mt-5 space-y-3 text-sm text-ink-soft">
            <li className="flex gap-3">
              <Marca relleno="bg-line-strong" className="mt-1.5" />
              Tres clases y un objeto a la vez: no reconoce materiales específicos ni varios objetos juntos.
            </li>
            <li className="flex gap-3">
              <Marca relleno="bg-line-strong" className="mt-1.5" />
              Tiempos y tamaños son metas hasta medirlos.
            </li>
            <li className="flex gap-3">
              <Marca relleno="bg-line-strong" className="mt-1.5" />
              El kit para ESP32 queda fuera de las pruebas hasta tener una placa con cámara.
            </li>
          </ul>
        </Placa>
      </div>
    </div>
  );
}
