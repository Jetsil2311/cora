"use client";

import { useSyncExternalStore } from "react";

/**
 * Valor guardado en localStorage que sobrevive a recargas (importante en plena
 * demostración). Es un almacén externo: los componentes lo leen con
 * useSyncExternalStore y el código fuera de React (bucles, temporizadores) lo
 * lee directo con leer(), siempre con el valor más reciente.
 */
export interface Almacen<T> {
  leer: () => T;
  escribir: (v: T | ((previo: T) => T)) => void;
  suscribir: (fn: () => void) => () => void;
  inicial: T;
}

export function crearAlmacen<T>(clave: string, inicial: T, alCargar?: (v: unknown) => T): Almacen<T> {
  let cache: T = inicial;
  let cargado = false;
  const oyentes = new Set<() => void>();

  const leer = () => {
    if (!cargado && typeof window !== "undefined") {
      cargado = true;
      try {
        const crudo = localStorage.getItem(clave);
        if (crudo != null) {
          const v = JSON.parse(crudo) as unknown;
          cache = alCargar ? alCargar(v) : (v as T);
        }
      } catch {
        cache = inicial;
      }
    }
    return cache;
  };

  const escribir: Almacen<T>["escribir"] = (v) => {
    cache = typeof v === "function" ? (v as (p: T) => T)(leer()) : v;
    try {
      localStorage.setItem(clave, JSON.stringify(cache));
    } catch {
      /* sin almacenamiento: queda en memoria */
    }
    oyentes.forEach((fn) => fn());
  };

  const suscribir = (fn: () => void) => {
    oyentes.add(fn);
    return () => {
      oyentes.delete(fn);
    };
  };

  return { leer, escribir, suscribir, inicial };
}

/** Lee un almacén desde un componente. En el servidor devuelve el valor inicial. */
export function useAlmacen<T>(a: Almacen<T>): T {
  return useSyncExternalStore(a.suscribir, a.leer, () => a.inicial);
}

const siempreIgual = () => () => {};

/** Un valor del navegador que no cambia (por ejemplo, si existe Web Serial). En el servidor, `servidor`. */
export function useDelNavegador<T>(leer: () => T, servidor: T): T {
  return useSyncExternalStore(siempreIgual, leer, () => servidor);
}
