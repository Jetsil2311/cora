/**
 * Pruebas de la regla de «vacío» por parecido (lib/vacio.ts). Se corren con `npm test`.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Probabilidades } from "../lib/clases";
import { combinar, mapaDeParecidos, normalizarL2, punto, similitudDeMapa, sugerirUmbral } from "../lib/vacio";

const ORG: Probabilidades = [0.9, 0.08, 0.02];

test("normalizarL2 deja el vector con largo 1 y no toca el original", () => {
  const v = [3, 4];
  const n = normalizarL2(v);
  assert.ok(Math.abs(punto(n, n) - 1) < 1e-6);
  assert.deepEqual(v, [3, 4]);
  // Vector de ceros: no divide entre cero
  assert.deepEqual(Array.from(normalizarL2([0, 0])), [0, 0]);
});

test("mapaDeParecidos: para cada zona, su mejor coincidencia en el banco", () => {
  // 2 zonas de 2 canales contra un banco de 2 zonas
  const banco = [...normalizarL2([1, 0]), ...normalizarL2([0, 1])];
  const zonas = [...normalizarL2([1, 1]), ...normalizarL2([0, 5])];
  const m = mapaDeParecidos(zonas, banco, 2);
  assert.equal(m.length, 2);
  assert.ok(Math.abs(m[0] - Math.SQRT1_2) < 1e-6);
  assert.ok(Math.abs(m[1] - 1) < 1e-6);
});

test("similitudDeMapa: manda la zona menos parecida; null sin mapa", () => {
  assert.equal(similitudDeMapa([0.95, 0.97, 0.6, 0.99]), 0.6);
  assert.equal(similitudDeMapa(null), null);
  assert.equal(similitudDeMapa([]), null);
});

test("combinar: todas las zonas arriba del umbral → vacío, con la similitud como puntuación", () => {
  const r = combinar(ORG, [0.97, 0.95, 0.99], 0.9);
  assert.equal(r.clase, "vacio");
  assert.equal(r.puntuacion, 0.95);
  assert.deepEqual(r.probs, [0, 0, 1]);
  assert.equal(r.vacio.esVacio, true);
  assert.deepEqual(r.vacio.mapa, [0.97, 0.95, 0.99]);
});

test("combinar: justo en el umbral cuenta como vacío", () => {
  assert.equal(combinar(ORG, [0.9, 0.95], 0.9).clase, "vacio");
});

test("combinar: una sola zona rara (el objeto) basta para que decida la red", () => {
  const r = combinar(ORG, [0.98, 0.97, 0.5, 0.99], 0.9);
  assert.equal(r.clase, "organico");
  assert.equal(r.vacio.similitud, 0.5);
});

test("combinar: sin referencias, decide la red sin tocar sus probabilidades", () => {
  const r = combinar(ORG, null, 0.9);
  assert.equal(r.clase, "organico");
  assert.equal(r.puntuacion, 0.9);
  assert.equal(r.probs, ORG);
  assert.equal(r.vacio.esVacio, false);
  assert.equal(combinar([0.1, 0.85, 0.05], [0.2], 0.9).clase, "inorganico");
});

test("sugerirUmbral: punto medio y si los grupos se separan", () => {
  assert.deepEqual(sugerirUmbral([0.95, 0.97], [0.7, 0.85]), { umbral: 0.9, separadas: true, margen: 0.95 - 0.85 });
  assert.equal(sugerirUmbral([0.8], [0.9])!.separadas, false);
  assert.equal(sugerirUmbral([], [0.9]), null);
});
