/**
 * Pruebas de la regla de «vacío» por parecido (lib/vacio.ts). Se corren con `npm test`.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Probabilidades } from "../lib/clases";
import { combinar, normalizarL2, punto, similitudMaxima, sugerirUmbral } from "../lib/vacio";

const ORG: Probabilidades = [0.9, 0.08, 0.02];

test("normalizarL2 deja el vector con largo 1 y no toca el original", () => {
  const v = [3, 4];
  const n = normalizarL2(v);
  assert.ok(Math.abs(punto(n, n) - 1) < 1e-6);
  assert.deepEqual(v, [3, 4]);
  // Vector de ceros: no divide entre cero
  assert.deepEqual(Array.from(normalizarL2([0, 0])), [0, 0]);
});

test("similitudMaxima: la mayor similitud coseno, o null sin referencias", () => {
  const refs = [normalizarL2([1, 0]), normalizarL2([0, 1])];
  assert.ok(Math.abs(similitudMaxima(normalizarL2([1, 1]), refs)! - Math.SQRT1_2) < 1e-6);
  assert.ok(Math.abs(similitudMaxima(normalizarL2([0, 5]), refs)! - 1) < 1e-6);
  assert.equal(similitudMaxima(normalizarL2([1, 1]), []), null);
});

test("combinar: arriba del umbral es vacío con la similitud como puntuación", () => {
  const r = combinar(ORG, 0.95, 0.9);
  assert.equal(r.clase, "vacio");
  assert.equal(r.puntuacion, 0.95);
  assert.deepEqual(r.probs, [0, 0, 1]);
  assert.equal(r.vacio.esVacio, true);
});

test("combinar: justo en el umbral cuenta como vacío", () => {
  assert.equal(combinar(ORG, 0.9, 0.9).clase, "vacio");
});

test("combinar: debajo del umbral o sin referencias, decide la red sin tocar sus probabilidades", () => {
  for (const s of [0.5, null]) {
    const r = combinar(ORG, s, 0.9);
    assert.equal(r.clase, "organico");
    assert.equal(r.puntuacion, 0.9);
    assert.equal(r.probs, ORG);
    assert.equal(r.vacio.esVacio, false);
  }
  assert.equal(combinar([0.1, 0.85, 0.05], 0.2, 0.9).clase, "inorganico");
});

test("sugerirUmbral: punto medio y si los grupos se separan", () => {
  assert.deepEqual(sugerirUmbral([0.95, 0.97], [0.7, 0.85]), { umbral: 0.9, separadas: true, margen: 0.95 - 0.85 });
  assert.equal(sugerirUmbral([0.8], [0.9])!.separadas, false);
  assert.equal(sugerirUmbral([], [0.9]), null);
});
