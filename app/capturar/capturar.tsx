"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Segmentado } from "@/components/controles";
import { PozoVideo, SelectorCamara } from "@/components/pozo-video";
import { Aviso, Barra, Boton, Etiqueta, Marca, Placa } from "@/components/ui";
import { CAPTURA_CLASE, CAPTURA_GRUPO, CAPTURA_OBJETO } from "@/lib/ajustes";
import { dibujarRecorte } from "@/lib/camara";
import { CLASES, NOMBRE, RELLENO, type Clase } from "@/lib/clases";
import {
  agregarFoto,
  borrarFoto,
  borrarTodas,
  FOTOS_POR_OBJETO,
  listarFotos,
  METAS_FOTOS,
  nombreArchivo,
  zipFotos,
  type Foto,
  type Grupo,
} from "@/lib/fotos";
import { descargarArchivo, sello } from "@/lib/historial";
import { TAMANO_ENTRADA } from "@/lib/sitio";
import { useCamara, useRecorte } from "@/lib/usar-camara";
import { useAlmacen } from "@/lib/usar-persistido";

const OPCIONES_CLASE = CLASES.map((c) => ({ id: c, nombre: NOMBRE[c].replace(/^./, (l) => l.toUpperCase()), marca: RELLENO[c] }));
const OPCIONES_GRUPO = [
  { id: "entrenar" as const, nombre: "Entrenar" },
  { id: "probar" as const, nombre: "Probar" },
];

/** Foto con su URL de miniatura (creada fuera del render y liberada al borrar). */
type FotoVista = Foto & { url: string };
const conUrl = (f: Foto): FotoVista => ({ ...f, url: URL.createObjectURL(f.blob) });

export function Capturar() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const camara = useCamara(videoRef);
  const { recorte, leerRecorte, setRecorte } = useRecorte();
  const [ajustando, setAjustando] = useState(false);
  const [destello, setDestello] = useState(0);

  const clase = useAlmacen(CAPTURA_CLASE);
  const grupo = useAlmacen(CAPTURA_GRUPO);
  const objeto = useAlmacen(CAPTURA_OBJETO);

  const [fotos, setFotos] = useState<FotoVista[]>([]);
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lienzo = useRef<HTMLCanvasElement | null>(null);
  const urls = useRef<string[]>([]);

  useEffect(() => {
    let vivo = true;
    listarFotos()
      .then((lista) => {
        if (!vivo) return;
        const vistas = lista.map(conUrl);
        urls.current.push(...vistas.map((f) => f.url));
        setFotos(vistas);
      })
      .catch(() => setError("Este navegador no deja guardar fotos (IndexedDB). Prueba en Chrome o Edge sin modo incógnito."))
      .finally(() => vivo && setCargando(false));
    const lista = urls.current;
    return () => {
      vivo = false;
      lista.forEach((u) => URL.revokeObjectURL(u));
      lista.length = 0;
    };
  }, []);

  const conObjeto = clase !== "vacio";
  const delObjeto = fotos.filter((f) => f.clase === clase && f.objeto === objeto);
  // Un objeto no puede estar en entrenar y en probar a la vez.
  const enOtroGrupo = conObjeto && delObjeto.some((f) => f.grupo !== grupo);
  const fotosObjeto = delObjeto.filter((f) => f.grupo === grupo).length;
  const cuenta = (g: Grupo, c: Clase) => fotos.filter((f) => f.grupo === g && f.clase === c).length;

  const tomar = async () => {
    const video = videoRef.current;
    if (!video || camara.estado !== "encendida" || ocupado || enOtroGrupo) return;
    if (!lienzo.current) lienzo.current = document.createElement("canvas");
    const canvas = lienzo.current;
    if (!dibujarRecorte(video, leerRecorte(), canvas, TAMANO_ENTRADA)) return;
    setOcupado(true);
    try {
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
      if (!blob) throw new Error("sin imagen");
      const n = conObjeto
        ? Math.max(0, ...delObjeto.map((f) => f.n)) + 1
        : Math.max(0, ...fotos.filter((f) => f.clase === "vacio").map((f) => f.n)) + 1;
      const foto = conUrl(await agregarFoto({ clase, grupo, objeto: conObjeto ? objeto : null, n, hora: Date.now(), blob }));
      urls.current.push(foto.url);
      setFotos((prev) => [...prev, foto]);
      setDestello((d) => d + 1);
    } catch {
      setError("No se pudo guardar la foto.");
    } finally {
      setOcupado(false);
    }
  };

  // Barra espaciadora = obturador (si el foco no está en un control)
  const alTecla = useEffectEvent((e: KeyboardEvent) => {
    if (e.code !== "Space" || e.repeat) return;
    const t = e.target as HTMLElement;
    if (t.closest("button, input, select, textarea, [role=radio], [role=switch], a")) return;
    e.preventDefault();
    void tomar();
  });
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => alTecla(e);
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  const bajarZip = async () => {
    if (!fotos.length) return;
    setOcupado(true);
    try {
      const datos = await zipFotos(fotos);
      descargarArchivo(`fotos-cora-${sello()}.zip`, new Uint8Array(datos), "application/zip");
    } finally {
      setOcupado(false);
    }
  };

  const borrarUna = async (id: number) => {
    await borrarFoto(id);
    setFotos((prev) => {
      prev.filter((f) => f.id === id).forEach((f) => URL.revokeObjectURL(f.url));
      return prev.filter((f) => f.id !== id);
    });
  };

  const borrarTodo = async () => {
    if (!confirm(`¿Borrar las ${fotos.length} fotos guardadas en este navegador? Descarga el ZIP antes si las necesitas.`)) return;
    await borrarTodas();
    fotos.forEach((f) => URL.revokeObjectURL(f.url));
    setFotos([]);
  };

  const setClase = (c: Clase) => CAPTURA_CLASE.escribir(c);
  const setGrupo = (g: Grupo) => CAPTURA_GRUPO.escribir(g);
  const setObjeto = (n: number) => CAPTURA_OBJETO.escribir(n);

  const listaParaObturar = camara.estado === "encendida" && !ocupado && !enOtroGrupo;
  const recientes = fotos.slice(-12).reverse();

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <Etiqueta>Capturar</Etiqueta>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Fotos propias para entrenar</h1>
          <p className="mt-2 text-ink-soft">
            Cada foto se guarda ya recortada a {TAMANO_ENTRADA}×{TAMANO_ENTRADA}, exactamente como la ve la red, con su clase, su
            grupo y su número de objeto. Se quedan en este navegador hasta que las bajes en un ZIP.
          </p>
        </div>
      </header>

      {error && <Aviso titulo="Algo falló">{error}</Aviso>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Placa className="p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-1">
            <Etiqueta>Video en vivo</Etiqueta>
            <div className="flex flex-wrap items-center gap-2">
              <SelectorCamara camara={camara} />
              {camara.estado === "encendida" && (
                <Boton tamano="sm" aria-pressed={ajustando} onClick={() => setAjustando((a) => !a)}>
                  {ajustando ? "Listo" : "Ajustar recorte"}
                </Boton>
              )}
            </div>
          </div>
          <PozoVideo
            videoRef={videoRef}
            camara={camara}
            recorte={recorte}
            setRecorte={setRecorte}
            ajustando={ajustando}
            tamEntrada={TAMANO_ENTRADA}
            destello={destello}
          />
          <p className="mt-3 px-1 text-sm text-ink-soft">
            El recorte es el mismo que usa /demo. Fíjalo antes de la primera foto: si cambia, hay que repetir fotos.
          </p>
        </Placa>

        <Placa className="space-y-5 p-4 sm:p-5">
          <div>
            <Etiqueta>Clase</Etiqueta>
            <Segmentado etiqueta="Clase de la foto" valor={clase} alCambiar={setClase} opciones={OPCIONES_CLASE} className="mt-2" />
          </div>
          <div>
            <Etiqueta>Grupo</Etiqueta>
            <Segmentado etiqueta="Grupo de la foto" valor={grupo} alCambiar={setGrupo} opciones={OPCIONES_GRUPO} className="mt-2" />
            <p className="mt-2 text-xs text-ink-soft">
              Los objetos de prueba nunca entran al entrenamiento: en el plan, 20 objetos por clase para entrenar y 10 para probar.
            </p>
          </div>

          {conObjeto && (
            <div>
              <Etiqueta>Objeto</Etiqueta>
              <div className="mt-2 flex items-center gap-2 rounded-full bg-surface p-2 shadow-well">
                <Boton tamano="sm" onClick={() => setObjeto(Math.max(1, objeto - 1))} aria-label="Objeto anterior">
                  −
                </Boton>
                <p className="flex-1 text-center">
                  <span className="text-2xl font-semibold text-ink tabular-nums">n.º {String(objeto).padStart(2, "0")}</span>
                  <span className="ml-2 text-sm text-ink-soft tabular-nums">
                    {fotosObjeto}/{FOTOS_POR_OBJETO} fotos
                  </span>
                </p>
                <Boton tamano="sm" onClick={() => setObjeto(objeto + 1)} aria-label="Objeto siguiente">
                  +
                </Boton>
              </div>
              {enOtroGrupo ? (
                <p className="mt-2 flex gap-2 text-sm font-semibold text-ink">
                  <Marca relleno="bg-warn" className="mt-1.5" />
                  <span>
                    Este objeto ya tiene fotos en «{grupo === "entrenar" ? "probar" : "entrenar"}». Un objeto no puede estar en los
                    dos grupos: cambia de número.
                  </span>
                </p>
              ) : fotosObjeto >= FOTOS_POR_OBJETO ? (
                <p className="mt-2 text-sm text-ink-soft">
                  Listas las {FOTOS_POR_OBJETO} fotos de este objeto.{" "}
                  <button type="button" className="rounded font-semibold text-ink underline" onClick={() => setObjeto(objeto + 1)}>
                    Pasar al objeto {objeto + 1}
                  </button>
                </p>
              ) : (
                <p className="mt-2 text-xs text-ink-soft">6 fotos por objeto, en posiciones y giros distintos.</p>
              )}
            </div>
          )}

          <div className="flex items-center gap-5 pt-1">
            <div className="grid size-32 shrink-0 place-items-center rounded-full bg-surface shadow-well">
              <button
                type="button"
                onClick={() => void tomar()}
                disabled={!listaParaObturar}
                className="neu-btn neu-btn-primario size-24 rounded-full text-sm font-semibold"
                aria-label={`Tomar foto de ${NOMBRE[clase]}`}
              >
                Foto
              </button>
            </div>
            <div className="min-w-0 flex-1 space-y-3">
              <div className="rounded-3xl bg-surface px-4 py-3 shadow-raised" aria-live="polite">
                <Etiqueta as="span">{NOMBRE[clase]} · {grupo}</Etiqueta>
                <p className="text-ink">
                  <span className="text-4xl font-semibold tracking-tight tabular-nums">{cuenta(grupo, clase)}</span>
                  <span className="text-ink-soft tabular-nums"> / {METAS_FOTOS[grupo][clase]}</span>
                </p>
                <p className="text-xs text-ink-soft">{fotos.length} fotos en total</p>
              </div>
              <Boton onClick={bajarZip} disabled={!fotos.length || ocupado} className="w-full">
                Descargar ZIP
              </Boton>
            </div>
          </div>
          <p className="text-xs text-ink-soft">Atajo: barra espaciadora para tomar la foto.</p>
        </Placa>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Placa className="p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-1">
            <Etiqueta>Avance contra el plan</Etiqueta>
            <Boton tamano="sm" onClick={borrarTodo} disabled={!fotos.length}>
              Borrar todas
            </Boton>
          </div>
          <div className="grid gap-x-8 gap-y-6 px-1 sm:grid-cols-2">
            {(["entrenar", "probar"] as const).map((g) => (
              <div key={g} className="space-y-3">
                <p className="font-semibold text-ink capitalize">{g}</p>
                {CLASES.map((c) => {
                  const n = cuenta(g, c);
                  const meta = METAS_FOTOS[g][c];
                  return (
                    <div key={c} className="grid grid-cols-[5.5rem_1fr_4.5rem] items-center gap-2 text-sm">
                      <span className="flex items-center gap-2 text-ink-soft">
                        <Marca relleno={RELLENO[c]} />
                        {NOMBRE[c]}
                      </span>
                      <Barra valor={n / meta} relleno={RELLENO[c]} alto="h-3.5" etiqueta={`${NOMBRE[c]} en ${g}`} />
                      <span className="text-right text-ink tabular-nums">
                        {n}/{meta}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <Etiqueta className="mt-6 px-1">Últimas fotos</Etiqueta>
          <div className="neu-scroll mt-2 overflow-x-auto rounded-[1.75rem] bg-surface p-3.5 shadow-well">
            {cargando ? (
              <p className="px-2 py-6 text-center text-sm text-ink-soft">Leyendo fotos guardadas…</p>
            ) : recientes.length === 0 ? (
              <p className="px-2 py-6 text-center text-sm text-ink-soft">Aún no hay fotos. Pon un objeto sobre la placa y toma la primera.</p>
            ) : (
              <ul className="flex gap-3">
                {recientes.map((f) => (
                  <Miniatura key={f.id} foto={f} borrar={() => void borrarUna(f.id)} />
                ))}
              </ul>
            )}
          </div>
        </Placa>

        <Placa className="p-4 sm:p-5">
          <Etiqueta>Reglas de etiquetado</Etiqueta>
          <ul className="mt-3 space-y-2.5 text-sm">
            <li className="flex gap-3 rounded-2xl bg-surface px-4 py-3 text-ink-soft shadow-well">
              <Marca relleno={RELLENO.organico} className="mt-1.5" />
              <span>
                <strong className="font-semibold text-ink">Orgánico:</strong> restos de comida, cáscaras y hojas.
              </span>
            </li>
            <li className="flex gap-3 rounded-2xl bg-surface px-4 py-3 text-ink-soft shadow-well">
              <Marca relleno={RELLENO.inorganico} className="mt-1.5" />
              <span>
                <strong className="font-semibold text-ink">Inorgánico:</strong> plástico, metal, vidrio, empaques, y papel o cartón
                limpios.
              </span>
            </li>
            <li className="flex gap-3 rounded-2xl bg-surface px-4 py-3 text-ink-soft shadow-well">
              <Marca relleno={RELLENO.vacio} className="mt-1.5" />
              <span>
                <strong className="font-semibold text-ink">Vacío:</strong> placa sin objeto, también con manos, sombras o polvo.
              </span>
            </li>
          </ul>
          <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-ink-soft">
            <li>Objetos de hasta 150 g y 10 cm.</li>
            <li>Escena fija: celular en su soporte, placa mate y limpia, luz estable.</li>
            <li>Alterna las clases en cada sesión para que la hora o la sombra no se vuelvan una pista falsa.</li>
            <li>Al final, revisa 20 fotos al azar y borra las borrosas.</li>
            <li>
              En Colab, lee las carpetas con <code className="font-mono">class_names=[&quot;organico&quot;, &quot;inorganico&quot;, &quot;vacio&quot;]</code>{" "}
              para que el orden de las clases coincida con el sitio.
            </li>
          </ul>
        </Placa>
      </div>
    </div>
  );
}

function Miniatura({ foto, borrar }: { foto: FotoVista; borrar: () => void }) {
  const nombre = nombreArchivo(foto);
  return (
    <li className="flex w-28 shrink-0 bg-surface shadow-raised-sm flex-col items-center gap-2 rounded-3xl p-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={foto.url} alt={nombre} width={96} height={96} className="size-24 rounded-2xl [image-rendering:pixelated]" />
      <span className="w-full truncate text-center font-mono text-[0.6rem] text-ink-soft" title={nombre}>
        {nombre.split("/").pop()}
      </span>
      <button type="button" onClick={borrar} className="neu-btn rounded-full px-3 py-0.5 text-xs font-semibold">
        Borrar
      </button>
    </li>
  );
}
