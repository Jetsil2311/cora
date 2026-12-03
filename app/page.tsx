import { RedAnimada } from "@/components/red-animada";
import { BotonEnlace, Cifra, Etiqueta, Marca, Placa } from "@/components/ui";
import { RELLENO } from "@/lib/clases";
import { SITIO } from "@/lib/sitio";
import { cifrasPrincipales } from "@/lib/tarjeta";

const CADENA = [
  { titulo: "Celular", texto: "Entra por Wi-Fi como webcam de la laptop (DroidCam)." },
  { titulo: "Navegador", texto: "Recorta la placa a 96×96 y la red decide con TF.js, en la GPU." },
  { titulo: "Arduino", texto: "Recibe una sola letra por USB: O, I, S o C." },
  { titulo: "Servo", texto: "Inclina la placa 35° hacia el lado correcto y regresa." },
];

const CLASES = [
  {
    nombre: "Orgánico",
    relleno: RELLENO.organico,
    texto: "Restos de comida, cáscaras y hojas.",
  },
  {
    nombre: "Inorgánico",
    relleno: RELLENO.inorganico,
    texto: "Plástico, metal, vidrio, empaques y papel o cartón limpios.",
  },
  {
    nombre: "Vacío",
    relleno: RELLENO.vacio,
    texto: "La placa sin objeto, aunque haya manos, sombras o polvo.",
  },
];

export default function Inicio() {
  const cifras = cifrasPrincipales();
  return (
    <div className="space-y-14 sm:space-y-20">
      <section className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <div className="motion-safe:animate-entrar">
          <Etiqueta>{SITIO.evento} · bote clasificador</Etiqueta>
          <h1 className="mt-3 text-5xl leading-[1.02] font-semibold tracking-tight text-ink text-balance sm:text-6xl">
            Una red neuronal que separa la basura.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-ink-soft text-pretty">
            La cámara del celular mira el objeto, la red decide en tu navegador si es orgánico o inorgánico y un servo
            inclina la placa hacia el lado correcto. Cualquiera puede descargar la misma red para su propia ESP32.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <BotonEnlace href="/demo" variante="primario" tamano="lg">
              Probar
            </BotonEnlace>
            <BotonEnlace href="/descargas" tamano="lg">
              Descargar
            </BotonEnlace>
          </div>
        </div>

        <Placa className="motion-safe:animate-entrar p-4 [animation-delay:120ms] sm:p-6" aria-label="Red neuronal animada">
          <div className="flex items-center justify-between px-1 pb-3">
            <Etiqueta>La red, pensando</Etiqueta>
            <span className="text-xs text-ink-soft">ilustración, no el modelo exacto</span>
          </div>
          <RedAnimada />
        </Placa>
      </section>

      <section aria-labelledby="cifras">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="cifras" className="text-2xl font-semibold tracking-tight text-ink">
            Tres números del modelo
          </h2>
          <BotonEnlace href="/modelo" tamano="sm">
            Ver cómo se midieron
          </BotonEnlace>
        </div>
        <div className="mt-5 grid gap-5 sm:grid-cols-3">
          {cifras.map((c) => (
            <Cifra
              key={c.nota}
              titulo={c.medido ? "Medido" : "Meta"}
              valor={c.valor}
              unidad={c.unidad}
              nota={c.nota}
            />
          ))}
        </div>
      </section>

      <section aria-labelledby="como" className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Placa>
          <Etiqueta>Cómo funciona</Etiqueta>
          <h2 id="como" className="mt-2 text-2xl font-semibold tracking-tight text-ink">
            Cuatro piezas en cadena. Todo el criterio vive en el navegador.
          </h2>
          <ol className="mt-6 grid gap-3 sm:grid-cols-2">
            {CADENA.map((p, i) => (
              <li key={p.titulo} className="flex gap-4 rounded-3xl bg-surface p-4 shadow-well">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface font-semibold text-ink shadow-raised-sm tabular-nums">
                  {i + 1}
                </span>
                <span>
                  <span className="block font-semibold text-ink">{p.titulo}</span>
                  <span className="block text-sm text-ink-soft">{p.texto}</span>
                </span>
              </li>
            ))}
          </ol>
        </Placa>

        <Placa>
          <Etiqueta>Tres clases</Etiqueta>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink">Una foto, un objeto.</h2>
          <ul className="mt-6 space-y-3">
            {CLASES.map((c) => (
              <li key={c.nombre} className="flex items-start gap-3 rounded-3xl bg-surface p-4 shadow-well">
                <Marca relleno={c.relleno} className="mt-1.5" />
                <span>
                  <span className="block font-semibold text-ink">{c.nombre}</span>
                  <span className="block text-sm text-ink-soft">{c.texto}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-ink-soft">Ante la duda, siempre inorgánico: así no se contamina la composta.</p>
        </Placa>
      </section>
    </div>
  );
}
