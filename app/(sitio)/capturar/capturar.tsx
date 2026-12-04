"use client";

import { Aperture, Camera, ChartBar, DownloadSimple, Images, ListChecks, Minus, Plus, Trash, Warning, X } from "@phosphor-icons/react/ssr";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Segmentado } from "@/components/controles";
import { PozoVideo, SelectorCamara } from "@/components/pozo-video";
import { Aviso, Barra, Boton, CabeceraTarjeta, cx, Marca, Placa } from "@/components/ui";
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
      descargarArchivo(`fotos-wi-jean-${sello()}.zip`, new Uint8Array(datos), "application/zip");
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
  const recientes = fotos.slice(-16).reverse();
  const nombreGrupo = grupo === "entrenar" ? "entrenar" : "probar";

  return (
    <div className="space-y-6 sm:space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 motion-safe:animate-entrar">
        <div className="min-w-0 max-w-3xl">
          <h1 className="text-3xl leading-[1.1] font-semibold tracking-tight text-ink sm:text-4xl">Capturar fotos</h1>
          <p className="mt-3 max-w-[62ch] text-base text-ink-soft sm:text-lg">
            Fotos de la placa recortadas a {TAMANO_ENTRADA}×{TAMANO_ENTRADA}, como las ve la red, para entrenarla. Se guardan en este
            navegador hasta que descargues el ZIP.
          </p>
        </div>
        <Boton variante="primario" tamano="lg" onClick={bajarZip} disabled={!fotos.length || ocupado}>
          <DownloadSimple size={18} weight="bold" aria-hidden="true" />
          Descargar ZIP · {fotos.length} {fotos.length === 1 ? "foto" : "fotos"}
        </Boton>
      </header>

      {error && <Aviso titulo="Algo falló">{error}</Aviso>}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* ── cámara ── */}
        <Placa className="p-4 sm:p-5 lg:col-span-7" aria-labelledby="t-camara">
          <CabeceraTarjeta id="t-camara" icono={<Camera size={18} weight="bold" />} titulo="Cámara" detalle="El recorte es el mismo que usa la demo">
            <SelectorCamara camara={camara} />
            {camara.estado === "encendida" && (
              <Boton tamano="sm" aria-pressed={ajustando} onClick={() => setAjustando((a) => !a)}>
                {ajustando ? "Guardar zona" : "Ajustar zona de análisis"}
              </Boton>
            )}
          </CabeceraTarjeta>
          <PozoVideo
            videoRef={videoRef}
            camara={camara}
            recorte={recorte}
            setRecorte={setRecorte}
            ajustando={ajustando}
            tamEntrada={TAMANO_ENTRADA}
            destello={destello}
            className="mt-4"
          />
          {ajustando && (
            <p className="mt-3 text-sm text-ink-soft">Fija la zona antes de la primera foto: si cambia después, hay que repetir fotos.</p>
          )}
        </Placa>

        {/* ── etiqueta y obturador ── */}
        <Placa className="flex flex-col gap-6 p-4 sm:p-5 lg:col-span-5" aria-label="Etiqueta de la foto">
          <div>
            <p id="r-clase" className="text-sm font-medium text-ink">
              Clase
            </p>
            <Segmentado etiqueta="Clase de la foto" valor={clase} alCambiar={setClase} opciones={OPCIONES_CLASE} className="mt-2" />
          </div>

          <div>
            <p className="text-sm font-medium text-ink">Grupo</p>
            <Segmentado etiqueta="Grupo de la foto" valor={grupo} alCambiar={setGrupo} opciones={OPCIONES_GRUPO} className="mt-2" />
            <p className="mt-2 text-xs text-ink-soft">Un objeto de prueba nunca se usa para entrenar.</p>
          </div>

          {conObjeto && (
            <div>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-medium text-ink">Objeto</p>
                <p className="text-xs text-ink-soft tabular-nums">
                  {fotosObjeto} de {FOTOS_POR_OBJETO} fotos
                </p>
              </div>
              <div className="mt-2 flex items-center gap-3 rounded-full border border-line bg-sunken p-1.5">
                <Boton tamano="icono" onClick={() => setObjeto(Math.max(1, objeto - 1))} aria-label="Objeto anterior">
                  <Minus size={16} weight="bold" />
                </Boton>
                <p className="flex-1 text-center font-mono text-xl font-semibold text-ink tabular-nums" aria-live="polite">
                  n.º {String(objeto).padStart(2, "0")}
                </p>
                <Boton tamano="icono" onClick={() => setObjeto(objeto + 1)} aria-label="Objeto siguiente">
                  <Plus size={16} weight="bold" />
                </Boton>
              </div>
              <div className="mt-2 flex gap-1" aria-hidden="true">
                {Array.from({ length: FOTOS_POR_OBJETO }, (_, i) => (
                  <span key={i} className={cx("h-1 flex-1 rounded-full", i < fotosObjeto ? RELLENO[clase] : "bg-line")} />
                ))}
              </div>
              {enOtroGrupo ? (
                <p className="mt-3 flex gap-2 rounded-xl bg-warn/14 px-3 py-2 text-sm text-ink">
                  <Warning size={18} weight="bold" className="mt-0.5 shrink-0 text-warn-ink" aria-hidden="true" />
                  Este objeto ya tiene fotos en «{grupo === "entrenar" ? "probar" : "entrenar"}». Cambia de número.
                </p>
              ) : (
                fotosObjeto >= FOTOS_POR_OBJETO && (
                  <button
                    type="button"
                    className="mt-3 text-sm font-medium text-accent-ink hover:underline"
                    onClick={() => setObjeto(objeto + 1)}
                  >
                    Objeto completo. Pasar al n.º {String(objeto + 1).padStart(2, "0")}
                  </button>
                )
              )}
            </div>
          )}

          <div className="mt-auto flex items-center gap-5 border-t border-line pt-5">
            <button
              type="button"
              onClick={() => void tomar()}
              disabled={!listaParaObturar}
              className="boton size-20 shrink-0 bg-accent-strong text-on-accent shadow-boton ring-4 ring-accent/20 hover:bg-accent-ink"
              aria-label={`Tomar foto de ${NOMBRE[clase]} para ${nombreGrupo}`}
              title="Tomar foto (barra espaciadora)"
            >
              <Aperture size={34} weight="bold" aria-hidden="true" />
            </button>
            <div className="min-w-0" aria-live="polite">
              <p className="text-xs text-ink-soft">
                {OPCIONES_CLASE.find((o) => o.id === clase)?.nombre} para {nombreGrupo}
              </p>
              <p className="text-ink">
                <span className="font-mono text-4xl font-semibold tracking-tight tabular-nums">{cuenta(grupo, clase)}</span>
                <span className="font-mono text-ink-soft tabular-nums"> / {METAS_FOTOS[grupo][clase]}</span>
              </p>
              <p className="mt-1 text-xs text-ink-faint">
                Barra espaciadora: <kbd className="rounded border border-line bg-sunken px-1 font-mono">Espacio</kbd>
              </p>
            </div>
          </div>
        </Placa>

        {/* ── avance ── */}
        <Placa className="p-4 sm:p-5 lg:col-span-7" aria-labelledby="t-avance">
          <CabeceraTarjeta id="t-avance" icono={<ChartBar size={18} weight="bold" />} titulo="Avance contra el plan" detalle={`${fotos.length} fotos en este navegador`}>
            <Boton tamano="sm" variante="fantasma" onClick={borrarTodo} disabled={!fotos.length}>
              <Trash size={16} weight="bold" aria-hidden="true" />
              Borrar todas
            </Boton>
          </CabeceraTarjeta>
          <div className="mt-5 grid gap-x-8 gap-y-6 sm:grid-cols-2">
            {(["entrenar", "probar"] as const).map((g) => (
              <div key={g} className="min-w-0 space-y-3">
                <p className="text-sm font-medium text-ink">{g === "entrenar" ? "Para entrenar" : "Para probar"}</p>
                {CLASES.map((c) => {
                  const n = cuenta(g, c);
                  const meta = METAS_FOTOS[g][c];
                  return (
                    <div key={c} className="grid grid-cols-[5.75rem_minmax(0,1fr)_4.5rem] items-center gap-2 text-sm">
                      <span className="flex items-center gap-2 text-ink-soft">
                        <Marca relleno={RELLENO[c]} />
                        {OPCIONES_CLASE.find((o) => o.id === c)?.nombre}
                      </span>
                      <Barra valor={n / meta} relleno={RELLENO[c]} etiqueta={`${NOMBRE[c]} para ${g}`} />
                      <span className="text-right font-mono text-ink tabular-nums">
                        {n}/{meta}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </Placa>

        {/* ── reglas ── */}
        <Placa className="p-4 sm:p-5 lg:col-span-5" aria-labelledby="t-reglas">
          <CabeceraTarjeta id="t-reglas" icono={<ListChecks size={18} weight="bold" />} titulo="Reglas de etiquetado" />
          <ul className="mt-5 divide-y divide-line text-sm">
            <li className="flex gap-3 pb-3">
              <Marca relleno={RELLENO.organico} className="mt-1.5" />
              <span className="text-ink-soft">
                <strong className="font-semibold text-ink">Orgánico:</strong> restos de comida, cáscaras y hojas.
              </span>
            </li>
            <li className="flex gap-3 py-3">
              <Marca relleno={RELLENO.inorganico} className="mt-1.5" />
              <span className="text-ink-soft">
                <strong className="font-semibold text-ink">Inorgánico:</strong> plástico, metal, vidrio, empaques, papel y cartón limpios.
              </span>
            </li>
            <li className="flex gap-3 pt-3">
              <Marca relleno={RELLENO.vacio} className="mt-1.5" />
              <span className="text-ink-soft">
                <strong className="font-semibold text-ink">Vacío:</strong> la placa sin objeto, también con manos, sombras o polvo.
              </span>
            </li>
          </ul>
          <ul className="mt-5 space-y-2 rounded-xl bg-sunken p-4 text-sm text-ink-soft">
            <li>Objetos de hasta 150 g y 10 cm.</li>
            <li>6 fotos por objeto, en posiciones y giros distintos.</li>
            <li>Escena fija: celular en su soporte, placa limpia, luz estable.</li>
            <li>Alterna las clases en cada sesión para que la luz no se vuelva una pista falsa.</li>
          </ul>
        </Placa>

        {/* ── últimas fotos ── */}
        <Placa className="p-4 sm:p-5 lg:col-span-12" aria-labelledby="t-fotos">
          <CabeceraTarjeta id="t-fotos" icono={<Images size={18} weight="bold" />} titulo="Últimas fotos" detalle="Las 16 más recientes" />
          <div className="desplazable mt-4 overflow-x-auto pb-1">
            {cargando ? (
              <p className="py-8 text-center text-sm text-ink-soft">Leyendo fotos guardadas…</p>
            ) : recientes.length === 0 ? (
              <p className="py-8 text-center text-sm text-ink-soft">Todavía no hay fotos.</p>
            ) : (
              <ul className="flex gap-3">
                {recientes.map((f) => (
                  <Miniatura key={f.id} foto={f} borrar={() => void borrarUna(f.id)} />
                ))}
              </ul>
            )}
          </div>
        </Placa>
      </div>
    </div>
  );
}

function Miniatura({ foto, borrar }: { foto: FotoVista; borrar: () => void }) {
  const nombre = nombreArchivo(foto);
  const corto = nombre.split("/").pop() ?? nombre;
  return (
    <li className="group relative w-28 shrink-0">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={foto.url}
        alt={nombre}
        width={96}
        height={96}
        className="aspect-square w-full rounded-xl border border-line [image-rendering:pixelated]"
      />
      <p className="mt-1.5 flex items-center gap-1.5 truncate font-mono text-[0.65rem] text-ink-soft" title={nombre}>
        <Marca relleno={RELLENO[foto.clase]} className="size-1.5" />
        {corto}
      </p>
      <button
        type="button"
        onClick={borrar}
        className="boton absolute top-1.5 right-1.5 size-7 bg-negro/60 text-blanco opacity-0 backdrop-blur-sm group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
        aria-label={`Borrar ${corto}`}
      >
        <X size={14} weight="bold" />
      </button>
    </li>
  );
}
