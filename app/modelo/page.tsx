import type { Metadata } from "next";
import { Aviso, Barra, Chip, Cifra, Encabezado, Etiqueta, Marca, Placa, cx } from "@/components/ui";
import { CLASES, NOMBRE, RELLENO } from "@/lib/clases";
import { cifrasPrincipales, METAS, TARJETA } from "@/lib/tarjeta";
import { MedirLatencia } from "./medir-latencia";

export const metadata: Metadata = {
  title: "Modelo",
  description: "Datos usados, arquitectura, precisión con objetos nuevos, matriz de confusión y latencia medida.",
};

/**
 * Rampa secuencial de un solo tono (el acento) por opacidad, de claro a oscuro.
 * Se detiene en 70 %: ahí la tinta todavía da 4.85:1 sobre la celda.
 */
const RAMPA = ["bg-surface", "bg-accent/10", "bg-accent/20", "bg-accent/35", "bg-accent/50", "bg-accent/70"];
function intensidad(f: number) {
  const cortes = [0.05, 0.15, 0.3, 0.5, 0.7];
  const i = cortes.findIndex((c) => f < c);
  return RAMPA[i === -1 ? RAMPA.length - 1 : i];
}

const pct = (x: number | null, dec = 0) => (x == null ? "—" : `${(x * 100).toFixed(dec)} %`);

export default function PaginaModelo() {
  const t = TARJETA;
  const pendiente = t.estado !== "medido";
  const p = t.prueba_objetos_nuevos;
  const d = t.datos;
  const [precision, contaminacion, latencia] = cifrasPrincipales(t);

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
  const etapas = [
    { t: `Entrada ${t.entrada.alto}×${t.entrada.ancho}×${t.entrada.canales}`, s: "píxeles 0–255" },
    { t: "Normaliza −1…1", s: "dentro del modelo" },
    { t: `${t.arquitectura.base} · α ${t.arquitectura.alpha}`, s: `pesos de ${t.arquitectura.pesos}` },
    { t: "Pooling global", s: "promedio" },
    { t: `Dropout ${t.arquitectura.dropout}`, s: "solo al entrenar" },
    { t: `Densa ${t.arquitectura.salidas}`, s: "softmax" },
  ];

  return (
    <div className="space-y-10">
      <Encabezado etiqueta="El modelo" titulo="Cómo está hecha la red y qué tan bien funciona">
        <p>
          La cifra que cuenta es la de objetos que la red nunca vio, no la de validación. Todo lo de esta página sale de{" "}
          <code className="rounded-full bg-surface px-2 py-0.5 font-mono text-sm text-ink shadow-pressed">public/model/tarjeta.json</code>, que
          escribe el cuaderno de exportación.
        </p>
      </Encabezado>

      {pendiente && (
        <Aviso titulo="Cifras pendientes de medir">
          El modelo todavía no tiene resultados publicados. Donde ves «meta», es el objetivo del plan, no un resultado.
        </Aviso>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* ── Datos ── */}
        <Placa aria-labelledby="t-datos">
          <Etiqueta>Datos</Etiqueta>
          <h2 id="t-datos" className="mt-1 text-2xl font-semibold tracking-tight text-ink">
            Fotos públicas para arrancar, fotos propias para ganar
          </h2>
          <p className="mt-2 text-sm text-ink-soft">
            {d.publico.nombre}, más fotos de nuestra placa tomadas con /capturar. {d.medido ? "Conteos reales." : "Valores del plan."}
          </p>
          <div className="mt-6 space-y-7">
            {filasDatos.map((f) => (
              <div key={f.clase}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="flex items-center gap-2 font-semibold text-ink capitalize">
                    <Marca relleno={RELLENO[f.clase]} />
                    {NOMBRE[f.clase]}
                  </span>
                  <span className="text-xs text-ink-soft">{f.objetos ? `${f.objetos} objetos propios` : "sin objetos: la placa sola"}</span>
                </div>
                <div className="mt-3 grid grid-cols-[6.5rem_1fr_4rem] items-center gap-x-3 gap-y-2 text-sm">
                  <span className="text-ink-soft">Público</span>
                  <Barra valor={f.publico / maxPublico} relleno={RELLENO[f.clase]} etiqueta={`Fotos públicas de ${NOMBRE[f.clase]}`} />
                  <span className="text-right text-ink tabular-nums">{f.publico ? `~${f.publico.toLocaleString("es-MX")}` : "—"}</span>
                  <span className="text-ink-soft">Propias</span>
                  <Barra valor={(f.entrenar + f.probar) / maxPropias} relleno={RELLENO[f.clase]} etiqueta={`Fotos propias de ${NOMBRE[f.clase]}`} />
                  <span className="text-right text-ink tabular-nums">{f.entrenar + f.probar}</span>
                </div>
                <p className="mt-2 text-xs text-ink-soft">
                  {f.entrenar} para entrenar · {f.probar} para probar
                  {f.objetos ? ` (${Math.round((f.objetos * 2) / 3)} y ${Math.round(f.objetos / 3)} objetos distintos)` : ""}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-ink-soft">
            Se separa por objeto, no por foto: los objetos de prueba nunca entran al entrenamiento.
          </p>
        </Placa>

        {/* ── Arquitectura ── */}
        <Placa aria-labelledby="t-arq">
          <Etiqueta>Arquitectura</Etiqueta>
          <h2 id="t-arq" className="mt-1 text-2xl font-semibold tracking-tight text-ink">
            Transferencia de aprendizaje con MobileNetV2
          </h2>
          <ol className="mt-5 space-y-3 rounded-[1.75rem] bg-surface p-3.5 shadow-well">
            {etapas.map((e, i) => (
              <li key={e.t} className="flex items-center gap-3 rounded-full bg-surface py-2 pr-4 pl-2 shadow-raised-sm">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface font-mono text-xs font-semibold text-ink-soft shadow-pressed">
                  {i + 1}
                </span>
                <span className="font-semibold text-ink">{e.t}</span>
                <span className="ml-auto text-right text-sm text-ink-soft">{e.s}</span>
              </li>
            ))}
            <li className="flex flex-wrap gap-2 px-1 pt-1">
              {CLASES.map((c) => (
                <span key={c} className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1 text-sm font-semibold text-ink shadow-raised-sm">
                  <Marca relleno={RELLENO[c]} />
                  {NOMBRE[c]}
                </span>
              ))}
            </li>
          </ol>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {(["fase1", "fase2"] as const).map((f, i) => (
              <div key={f} className="rounded-3xl bg-surface p-4 shadow-well">
                <Etiqueta>Fase {i + 1}</Etiqueta>
                <p className="mt-1 font-semibold text-ink">{t.entrenamiento[f].detalle}</p>
                <p className="text-sm text-ink-soft">
                  {t.entrenamiento[f].epocas} épocas · tasa {t.entrenamiento[f].tasa}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-ink-soft">
            Aumento suave: giros, rotación de ±20°, brillo y contraste de ±20 % y zoom de ±15 %. Se detiene si la validación
            deja de mejorar.
          </p>
        </Placa>

        {/* ── Precisión ── */}
        <Placa aria-labelledby="t-precision">
          <Etiqueta>Precisión con objetos nuevos</Etiqueta>
          <h2 id="t-precision" className="mt-1 text-2xl font-semibold tracking-tight text-ink">
            {p.fotos ? `${p.fotos} fotos de objetos nunca vistos` : "Objetos que la red nunca vio"}
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Cifra titulo={precision.medido ? "Aciertos" : "Meta de aciertos"} valor={precision.valor} unidad="%" nota={`meta ≥ ${METAS.precision * 100} %`} />
            <Cifra
              titulo={contaminacion.medido ? "Inorgánico → orgánico" : "Meta de contaminación"}
              valor={contaminacion.valor}
              unidad="%"
              nota="contamina la composta · meta ≤ 5 %"
            />
          </div>
          <div className="mt-5 space-y-3">
            {CLASES.map((c) => (
              <div key={c} className="grid grid-cols-[6.5rem_1fr_4rem] items-center gap-3 text-sm">
                <span className="flex items-center gap-2 font-semibold text-ink">
                  <Marca relleno={RELLENO[c]} />
                  {NOMBRE[c]}
                </span>
                <Barra valor={p.por_clase[c] ?? 0} relleno={RELLENO[c]} etiqueta={`Aciertos en ${NOMBRE[c]}`} />
                <span className="text-right text-ink tabular-nums">{pct(p.por_clase[c])}</span>
              </div>
            ))}
          </div>
          {t.validacion.precision != null && (
            <p className="mt-4 text-sm text-ink-soft">Validación (no cuenta para la meta): {pct(t.validacion.precision, 1)}</p>
          )}
        </Placa>

        {/* ── Matriz de confusión ── */}
        <Placa aria-labelledby="t-matriz">
          <Etiqueta>Matriz de confusión</Etiqueta>
          <h2 id="t-matriz" className="mt-1 text-2xl font-semibold tracking-tight text-ink">
            Dónde se equivoca
          </h2>
          <p className="mt-2 text-sm text-ink-soft">
            Filas: lo que era. Columnas: lo que dijo la red. Más coral, más fotos.
          </p>
          <div className="mt-5 overflow-x-auto rounded-[1.75rem] bg-surface p-4 shadow-well">
            <table className="w-full table-fixed border-separate border-spacing-2 text-center text-sm">
              <caption className="sr-only">Matriz de confusión con objetos nuevos</caption>
              <thead>
                <tr>
                  <th scope="col" className="w-24" />
                  {CLASES.map((c) => (
                    <th key={c} scope="col" className="pb-1 text-xs font-semibold text-ink-soft">
                      dijo {NOMBRE[c]}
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
                      <th scope="row" className="pr-1 text-right text-xs font-semibold text-ink-soft">
                        era {NOMBRE[real]}
                      </th>
                      {CLASES.map((pred, j) => {
                        const n = fila?.[j];
                        const f = n != null && total ? n / total : null;
                        return (
                          <td
                            key={pred}
                            title={n != null && f != null ? `Era ${NOMBRE[real]}, dijo ${NOMBRE[pred]}: ${n} fotos (${pct(f)})` : undefined}
                            className={cx(
                              "h-16 rounded-2xl font-semibold text-ink shadow-pressed tabular-nums",
                              f == null ? "bg-surface" : intensidad(f),
                            )}
                          >
                            {n ?? "—"}
                            {f != null && <span className="block text-[0.7rem] font-normal text-ink">{pct(f)}</span>}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!matriz && <p className="mt-3 text-sm text-ink-soft">Se llena al evaluar con las fotos de prueba (paso 9 del plan).</p>}
        </Placa>

        {/* ── Latencia ── */}
        <Placa aria-labelledby="t-latencia">
          <Etiqueta>Latencia</Etiqueta>
          <h2 id="t-latencia" className="mt-1 text-2xl font-semibold tracking-tight text-ink">
            Cuánto tarda una foto
          </h2>
          <div className="mt-5">
            <Cifra
              titulo={latencia.medido ? `Medido${t.latencia_ms.equipo ? ` en ${t.latencia_ms.equipo}` : ""}` : "Meta"}
              valor={latencia.valor}
              unidad="ms"
              nota="por foto, con la red en la GPU del navegador"
            />
          </div>
          <div className="mt-5">
            <MedirLatencia />
          </div>
        </Placa>

        {/* ── Paridad ── */}
        <Placa aria-labelledby="t-paridad">
          <Etiqueta>Una red, dos destinos</Etiqueta>
          <h2 id="t-paridad" className="mt-1 text-2xl font-semibold tracking-tight text-ink">
            La misma red en Colab, en el sitio y en la ESP32
          </h2>
          <ul className="mt-5 space-y-3 rounded-[1.75rem] bg-surface p-3.5 shadow-well">
            {[
              {
                t: "Diferencia Colab ↔ sitio",
                v: t.paridad.max_diferencia_colab_sitio != null ? t.paridad.max_diferencia_colab_sitio.toFixed(3) : "—",
                m: `meta ≤ ${METAS.diferenciaColabSitio}`,
              },
              { t: "Precisión int8 (ESP32)", v: pct(t.paridad.precision_int8, 1), m: "baja ≤ 3 puntos" },
              { t: "Tamaño TF.js (float16)", v: t.tamano_kb.tfjs != null ? `${t.tamano_kb.tfjs} KB` : "—", m: "~1 MB" },
              {
                t: "Tamaño TFLite int8",
                v: t.tamano_kb.tflite_int8 != null ? `${t.tamano_kb.tflite_int8} KB` : "—",
                m: "meta < 1 MB",
              },
            ].map((r) => (
              <li key={r.t} className="flex flex-wrap bg-surface shadow-raised-sm items-center gap-x-3 gap-y-1 rounded-full px-5 py-2.5">
                <span className="font-semibold text-ink">{r.t}</span>
                <span className="ml-auto font-mono text-ink tabular-nums">{r.v}</span>
                <Chip>{r.m}</Chip>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-ink-soft">
            Listo cuando una foto da casi las mismas probabilidades en los tres lugares y los tres clasifican igual el conjunto
            de prueba (±3 puntos).
          </p>
        </Placa>
      </div>

      <Placa>
        <Etiqueta>Lo que no se promete</Etiqueta>
        <p className="mt-2 max-w-3xl text-ink-soft">
          Los tiempos y tamaños son metas hasta medirlos. El kit para ESP32 queda fuera de las pruebas hasta tener una placa con
          cámara. Solo se reconocen tres clases con un objeto a la vez: no materiales específicos ni varios objetos juntos.
        </p>
      </Placa>
    </div>
  );
}
