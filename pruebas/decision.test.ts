/**
 * Pruebas de la máquina de estados (lib/decision.ts). Se corren con `npm test`.
 * Simulan cuadros cada 200 ms (≈ 5 por segundo) y el FIN del Arduino.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Probabilidades } from "../lib/clases";
import { Decisor, type Accion, type Estado, type Fila, type Letra } from "../lib/decision";

const ORG: Probabilidades = [0.92, 0.06, 0.02];
const INORG: Probabilidades = [0.05, 0.93, 0.02];
const VACIO: Probabilidades = [0.02, 0.03, 0.95];
const DUDOSO: Probabilidades = [0.6, 0.36, 0.04];
const ORG_BAJO: Probabilidades = [0.84, 0.14, 0.02];

type Enviada = { t: number; letra: Letra };

function simular(
  d: Decisor,
  guion: (t: number, enviadas: Enviada[]) => Probabilidades,
  { finMs = 2000 as number | null, hasta = 20000 } = {},
) {
  const enviadas: Enviada[] = [];
  const filas = new Map<number, Fila>();
  const estados: Estado[] = [];
  let t = 0;
  let finEn: number | null = null;
  const aplicar = (acc: Accion[]) => {
    for (const a of acc) {
      if (a.tipo === "enviar") {
        enviadas.push({ t, letra: a.letra });
        if (finMs != null) finEn = t + finMs;
      } else filas.set(a.fila.id, a.fila);
    }
  };
  d.listo(0);
  while (t <= hasta) {
    if (finEn != null && t >= finEn) {
      finEn = null;
      aplicar(d.paso({ tipo: "fin", t }));
    }
    aplicar(d.paso({ tipo: "cuadro", probs: guion(t, enviadas), t }));
    if (estados[estados.length - 1] !== d.estadoActual) estados.push(d.estadoActual);
    t += 200;
  }
  return { enviadas, filas: [...filas.values()], estados };
}

test("orgánico claro: manda O, cae y vuelve a Espera", () => {
  const r = simular(new Decisor(), (t, env) => (t < 400 || env.length ? VACIO : ORG));
  assert.deepEqual(
    r.enviadas.map((e) => e.letra),
    ["O"],
  );
  assert.equal(r.filas[0].decision, "organico");
  assert.equal(r.filas[0].duda, false);
  assert.equal(r.filas[0].resultado, "ok");
  assert.deepEqual(r.estados, ["espera", "detectado", "estabilizar", "decidir", "mover", "verificar", "espera"]);
});

test("inorgánico claro: manda I sin duda", () => {
  const r = simular(new Decisor(), (t, env) => (t < 400 || env.length ? VACIO : INORG));
  assert.deepEqual(
    r.enviadas.map((e) => e.letra),
    ["I"],
  );
  assert.equal(r.filas[0].duda, false);
  assert.equal(r.filas[0].forzado, false);
});

test("dudoso: no estabiliza y a los 4 s decide inorgánico con DUDA", () => {
  const r = simular(new Decisor(), (t, env) => (t < 400 || env.length ? VACIO : DUDOSO));
  assert.deepEqual(
    r.enviadas.map((e) => e.letra),
    ["I"],
  );
  assert.equal(r.filas[0].duda, true);
  assert.equal(r.filas[0].forzado, true);
  assert.ok(r.enviadas[0].t >= 800 + 4000);
});

test("umbral 0.90: orgánico estable a 0.84 va a inorgánico con DUDA", () => {
  const r = simular(new Decisor({ umbralOrganico: 0.9 }), (t, env) => (t < 400 || env.length ? VACIO : ORG_BAJO));
  assert.deepEqual(
    r.enviadas.map((e) => e.letra),
    ["I"],
  );
  assert.equal(r.filas[0].duda, true);
  assert.equal(r.filas[0].forzado, false);
});

test("atorado: cada reintento sacude y vuelve a inclinar (O, S, O, S, O) y luego OBJETO ATORADO", () => {
  let retirado = false;
  const r = simular(
    new Decisor(),
    (t, env) => {
      if (t < 400) return VACIO;
      if (env.length >= 5 && t > env[4].t + 5000) retirado = true;
      return retirado ? VACIO : ORG;
    },
    { finMs: 700, hasta: 30000 },
  );
  assert.deepEqual(
    r.enviadas.map((e) => e.letra),
    ["O", "S", "O", "S", "O"],
  );
  assert.equal(r.filas[0].resultado, "atorado");
  assert.equal(r.filas[0].reintentos, 2);
  assert.ok(r.estados.includes("atorado"));
  assert.equal(r.estados[r.estados.length - 1], "espera");
});

test("la inclinación después de sacudir no sale hasta el FIN de la sacudida", () => {
  const r = simular(new Decisor(), (t) => (t < 400 ? VACIO : ORG), { finMs: 700, hasta: 12000 });
  const s = r.enviadas.findIndex((e) => e.letra === "S");
  assert.ok(s > 0);
  assert.equal(r.enviadas[s + 1].letra, "O");
  assert.ok(r.enviadas[s + 1].t >= r.enviadas[s].t + 700);
});

test("objeto que se suelta con el reintento: S, otra vez O, placa vacía y cierra bien", () => {
  const r = simular(
    new Decisor(),
    // Sigue en la placa hasta que termina la segunda inclinación (tercera letra).
    (t, env) => (t < 400 ? VACIO : env.length >= 3 && t >= env[2].t + 700 ? VACIO : ORG),
    { finMs: 700, hasta: 20000 },
  );
  assert.deepEqual(
    r.enviadas.map((e) => e.letra),
    ["O", "S", "O"],
  );
  assert.equal(r.filas[0].resultado, "ok");
  assert.equal(r.filas[0].reintentos, 1);
});

test("inorgánico atorado: el reintento vuelve a inclinar hacia inorgánico", () => {
  const r = simular(
    new Decisor(),
    (t, env) => (t < 400 ? VACIO : env.length >= 3 && t >= env[2].t + 700 ? VACIO : INORG),
    { finMs: 700, hasta: 20000 },
  );
  assert.deepEqual(
    r.enviadas.map((e) => e.letra),
    ["I", "S", "I"],
  );
  assert.equal(r.filas[0].resultado, "ok");
});

test("si la sacudida no responde FIN, a los 4 s inclina igual y lo marca", () => {
  const d = new Decisor();
  d.listo(0);
  const enviadas: Letra[] = [];
  const filas: Fila[] = [];
  const aplicar = (acc: Accion[]) => {
    for (const a of acc) {
      if (a.tipo === "enviar") enviadas.push(a.letra);
      else filas.push(a.fila);
    }
  };
  let t = 0;
  // Decide orgánico y recibe FIN de la primera inclinación; el objeto no cae.
  for (; enviadas.length === 0; t += 200) aplicar(d.paso({ tipo: "cuadro", probs: ORG, t }));
  aplicar(d.paso({ tipo: "fin", t }));
  // Verifica sin éxito hasta mandar S; luego el Arduino se queda callado.
  for (; enviadas.length < 2; t += 200) aplicar(d.paso({ tipo: "cuadro", probs: ORG, t }));
  assert.equal(enviadas[1], "S");
  const tS = t;
  for (; enviadas.length < 3 && t < tS + 6000; t += 200) aplicar(d.paso({ tipo: "tick", t }));
  assert.equal(enviadas[2], "O");
  assert.ok(t - tS >= 4000);
  assert.equal(filas[filas.length - 1].sinFin, true);
});

test("sin FIN del Arduino: espera 4 s, lo marca y verifica igual", () => {
  const r = simular(
    new Decisor(),
    (t, env) => (t < 400 ? VACIO : env.length && t > env[0].t + 1000 ? VACIO : ORG),
    { finMs: null },
  );
  assert.equal(r.filas[0].sinFin, true);
  assert.equal(r.filas[0].resultado, "ok");
});

test("objeto retirado mientras estabiliza: vuelve a Espera sin mover", () => {
  const r = simular(new Decisor(), (t) => (t >= 400 && t < 1200 ? DUDOSO : VACIO), { hasta: 8000 });
  assert.equal(r.enviadas.length, 0);
  assert.equal(r.filas.length, 0);
});

test("un cuadro suelto no llega a Estabilizar", () => {
  const r = simular(new Decisor(), (t) => (t === 1000 ? ORG : VACIO), { hasta: 5000 });
  assert.equal(r.enviadas.length, 0);
  assert.ok(!r.estados.includes("estabilizar"));
});

test("reiniciar a mitad del ciclo cancela la fila y vuelve a Espera", () => {
  const d = new Decisor();
  d.listo(0);
  let t = 0;
  const filas: Fila[] = [];
  for (let i = 0; i < 12; i++) {
    for (const a of d.paso({ tipo: "cuadro", probs: ORG, t })) if (a.tipo === "fila") filas.push(a.fila);
    t += 200;
  }
  assert.equal(d.estadoActual, "mover");
  for (const a of d.reiniciar(t)) if (a.tipo === "fila") filas.push(a.fila);
  assert.equal(d.estadoActual, "espera");
  assert.equal(filas[filas.length - 1].resultado, "cancelado");
});
