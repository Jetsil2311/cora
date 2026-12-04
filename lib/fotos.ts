/**
 * fotos.ts · las fotos de /capturar se guardan en el navegador (IndexedDB) para
 * no perderlas al recargar. Nada se sube: se bajan en un ZIP por grupo y clase.
 */
import { zip, type Zippable } from "fflate";
import type { Clase } from "./clases";

export type Grupo = "entrenar" | "probar";

export interface Foto {
  id: number;
  clase: Clase;
  grupo: Grupo;
  /** Número de objeto (orgánico e inorgánico). En vacío es null. */
  objeto: number | null;
  /** Número de foto dentro del objeto (o consecutivo en vacío). */
  n: number;
  hora: number;
  blob: Blob;
}

/** Metas del plan: fotos propias por clase y grupo, y fotos por objeto. */
export const METAS_FOTOS: Record<Grupo, Record<Clase, number>> = {
  entrenar: { organico: 120, inorganico: 120, vacio: 120 },
  probar: { organico: 60, inorganico: 60, vacio: 30 },
};
export const FOTOS_POR_OBJETO = 6;

const BD = "cora-capturas";
const ALMACEN = "fotos";

function abrir(): Promise<IDBDatabase> {
  return new Promise((resolver, rechazar) => {
    const pet = indexedDB.open(BD, 1);
    pet.onupgradeneeded = () => {
      const bd = pet.result;
      if (!bd.objectStoreNames.contains(ALMACEN)) bd.createObjectStore(ALMACEN, { keyPath: "id", autoIncrement: true });
    };
    pet.onsuccess = () => resolver(pet.result);
    pet.onerror = () => rechazar(pet.error);
  });
}

async function transaccion<T>(modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const bd = await abrir();
  return new Promise<T>((resolver, rechazar) => {
    const tx = bd.transaction(ALMACEN, modo);
    const pet = fn(tx.objectStore(ALMACEN));
    tx.oncomplete = () => {
      bd.close();
      resolver(pet.result);
    };
    tx.onerror = () => {
      bd.close();
      rechazar(tx.error);
    };
  });
}

export function listarFotos(): Promise<Foto[]> {
  return transaccion("readonly", (s) => s.getAll() as IDBRequest<Foto[]>);
}

export async function agregarFoto(f: Omit<Foto, "id">): Promise<Foto> {
  const id = await transaccion("readwrite", (s) => s.add(f) as IDBRequest<number>);
  return { ...f, id };
}

export function borrarFoto(id: number): Promise<undefined> {
  return transaccion("readwrite", (s) => s.delete(id) as IDBRequest<undefined>);
}

export function borrarTodas(): Promise<undefined> {
  return transaccion("readwrite", (s) => s.clear() as IDBRequest<undefined>);
}

const dos = (n: number) => String(n).padStart(2, "0");

export function nombreArchivo(f: Foto): string {
  const base = f.objeto != null ? `${f.clase}_obj${dos(f.objeto)}_f${dos(f.n)}` : `${f.clase}_${String(f.n).padStart(4, "0")}`;
  return `${f.grupo}/${f.clase}/${base}.png`;
}

/** ZIP con entrenar/<clase>/… y probar/<clase>/…, más un CSV con el objeto de cada foto. */
export async function zipFotos(fotos: Foto[]): Promise<Uint8Array> {
  const contenido: Zippable = {};
  const filas = ["archivo,grupo,clase,objeto,foto,fecha_hora"];
  for (const f of fotos) {
    const nombre = nombreArchivo(f);
    contenido[`fotos-wi-jean/${nombre}`] = [new Uint8Array(await f.blob.arrayBuffer()), { level: 0 }];
    filas.push([nombre, f.grupo, f.clase, f.objeto ?? "", f.n, new Date(f.hora).toISOString()].join(","));
  }
  contenido["fotos-wi-jean/objetos.csv"] = new TextEncoder().encode(filas.join("\n") + "\n");
  return new Promise((resolver, rechazar) => zip(contenido, (e, datos) => (e ? rechazar(e) : resolver(datos))));
}
