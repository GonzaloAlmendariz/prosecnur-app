// Acceso inmutable y genérico a las raíces del lienzo. La ruta de la interfaz empieza por la raíz
// ("regla", "cuando", "expr" o "__ay" en la ayuda) y sigue con la ruta del modelo: ["regla", "items", 1, "a"].
import type { Nodo, Ruta } from "../tipos";

export type ClaveRaiz = "regla" | "cuando" | "expr" | "__ay";
export type Raices = Partial<Record<ClaveRaiz, Nodo | null>>;

type Objeto = { [k: string]: unknown };
const esObjeto = (v: unknown): v is Objeto => typeof v === "object" && v !== null && !Array.isArray(v);

export function esNodo(v: unknown): v is Nodo {
  return esObjeto(v) && typeof v.k === "string";
}

export const claveDe = (r: Ruta): string => r.join(".");
export const camino = (s: string): Ruta => (s === "" ? [] : s.split(".").map((x) => (/^\d+$/.test(x) ? Number(x) : x)));
export const mismaRuta = (a: Ruta | null | undefined, b: Ruta | null | undefined): boolean => !!a && !!b && claveDe(a) === claveDe(b);
/** `b` está dentro de `a` (o es `a`). */
export const dentroDe = (a: Ruta, b: Ruta): boolean => b.length >= a.length && a.every((x, i) => String(b[i]) === String(x));

export function obtenerEn(raiz: unknown, ruta: Ruta): unknown {
  let o: unknown = raiz;
  for (const k of ruta) {
    if (Array.isArray(o) && typeof k === "number") o = o[k];
    else if (esObjeto(o)) o = o[String(k)];
    else return undefined;
  }
  return o;
}

/** Copia con `valor` en `ruta`; los objetos y listas del camino se copian, el resto se comparte. */
export function ponerEn(raiz: unknown, ruta: Ruta, valor: unknown): unknown {
  if (!ruta.length) return valor;
  const [k, ...resto] = ruta;
  if (Array.isArray(raiz) && typeof k === "number") {
    const copia = raiz.slice();
    copia[k] = ponerEn(copia[k], resto, valor);
    return copia;
  }
  const base: Objeto = esObjeto(raiz) ? { ...raiz } : {};
  base[String(k)] = ponerEn(base[String(k)], resto, valor);
  return base;
}

export function nodoEn(raices: Raices, ruta: Ruta): Nodo | null | undefined {
  const v = obtenerEn(raices, ruta);
  if (v === null) return null;
  return esNodo(v) ? v : undefined;
}

export function ponerRaices(raices: Raices, ruta: Ruta, valor: unknown): Raices {
  const r = ponerEn(raices, ruta, valor);
  return esObjeto(r) ? (r as Raices) : raices;
}

export function listaEn(raices: Raices, ruta: Ruta): unknown[] {
  const v = obtenerEn(raices, ruta);
  return Array.isArray(v) ? v : [];
}

/** Marca de lugar para mover una pieza: se pone en su sitio viejo, se inserta en el nuevo y se retira la marca. */
export const MARCA: Nodo = { k: "resp" };

/** Quita la primera aparición de `marca` (por identidad). En una lista de más de dos la fila se cierra. */
export function quitarMarca(raiz: unknown, marca: unknown = MARCA): unknown {
  const ruta = caminoDe(raiz, marca);
  if (!ruta || !ruta.length) return raiz;
  const padre = obtenerEn(raiz, ruta.slice(0, -1));
  const i = ruta[ruta.length - 1];
  if (Array.isArray(padre) && typeof i === "number" && ruta[ruta.length - 2] === "items" && padre.length > 2) {
    return ponerEn(raiz, ruta.slice(0, -1), padre.filter((_, j) => j !== i));
  }
  return ponerEn(raiz, ruta, null);
}

/** Ruta del objeto `buscado` (por identidad) dentro de `raiz`. */
export function caminoDe(raiz: unknown, buscado: unknown, ruta: Ruta = []): Ruta | null {
  if (raiz === buscado) return ruta;
  if (Array.isArray(raiz)) {
    for (let i = 0; i < raiz.length; i++) {
      const r = caminoDe(raiz[i], buscado, ruta.concat(i));
      if (r) return r;
    }
    return null;
  }
  if (!esObjeto(raiz)) return null;
  for (const [k, v] of Object.entries(raiz)) {
    if (typeof v !== "object" || v === null) continue;
    const r = caminoDe(v, buscado, ruta.concat(k));
    if (r) return r;
  }
  return null;
}
