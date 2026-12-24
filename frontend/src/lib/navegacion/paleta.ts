// Paleta de comandos (L30, maqueta m/L30-paleta): buscar cualquier vista de la app desde el teclado.
//
// La búsqueda corre sobre el manifiesto de navegación (las mismas direcciones que recorre el QA), así que una
// vista nueva aparece en la paleta sin registrarla en otro lado. Cada resultado lleva su ruta de migas
// («Monitoreo › Territorial › Avance») porque «Avance» a secas existe en varios módulos.

import type { NodoNavegacion } from "./manifiesto";
import { sinonimosDe } from "./sinonimos";

export type ResultadoPaleta = {
  clave: string;
  label: string;
  /** «Módulo › Sección»: de dónde cuelga. */
  ruta: string;
  href: string;
  nivel: NodoNavegacion["nivel"];
};

export function plano(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** Migas del nodo, de la raíz del módulo hasta su padre. */
export function migasDe(nodo: NodoNavegacion, porClave: ReadonlyMap<string, NodoNavegacion>): string[] {
  const migas: string[] = [];
  let padre = nodo.padre ? porClave.get(nodo.padre) : undefined;
  while (padre) {
    migas.unshift(padre.label);
    padre = padre.padre ? porClave.get(padre.padre) : undefined;
  }
  return migas;
}

/** Palabras de la consulta que buscan algo: sin artículos ni preposiciones. */
const VACIAS = new Set(["de", "del", "la", "las", "el", "los", "en", "y", "o", "a", "al", "un", "una", "por", "para", "con"]);
export function palabrasDe(consulta: string): string[] {
  const todas = plano(consulta).split(/[^a-z0-9ñ_-]+/).filter(Boolean);
  const utiles = todas.filter((p) => !VACIAS.has(p));
  return utiles.length ? utiles : todas;
}

/** `a` y `b` difieren en `tope` letras o menos: una de más, una de menos, cambiada o dos vecinas invertidas. */
function cercanas(a: string, b: string, tope: number): boolean {
  if (Math.abs(a.length - b.length) > tope) return false;
  let previa: number[] = [];
  let fila = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const igual = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(fila[j]! + 1, nueva[j - 1]! + 1, fila[j - 1]! + igual);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, previa[j - 2]! + 1);
      nueva.push(v);
    }
    previa = fila;
    fila = nueva;
  }
  return fila[b.length]! <= tope;
}

/**
 * Cuánto casa una palabra con un texto: 3 si una palabra suya empieza así, 2 si la contiene, 1 con un error de tecleo
 * y 0 si no casa. Los errores se admiten desde cinco letras, sobre la palabra o su comienzo.
 */
export function casa(palabra: string, texto: string): 0 | 1 | 2 | 3 {
  const palabras = plano(texto).split(/[^a-z0-9ñ_-]+/);
  if (palabras.some((t) => t.startsWith(palabra))) return 3;
  if (palabra.length > 2 && palabras.some((t) => t.includes(palabra))) return 2;
  if (palabra.length < 5) return 0;
  const tope = palabra.length >= 8 ? 2 : 1;
  return palabras.some((t) => t.length >= 4 && (cercanas(palabra, t, tope) || cercanas(palabra, t.slice(0, palabra.length), tope))) ? 1 : 0;
}

/** Puntaje de un texto para la consulta, o null si alguna palabra no aparece en él. */
export function puntajeDe(palabras: readonly string[], texto: string): number | null {
  let puntos = 0;
  for (const p of palabras) {
    const c = casa(p, texto);
    if (!c) return null;
    puntos += c;
  }
  return puntos;
}

/**
 * Vistas que casan con la consulta. Cada palabra tiene que aparecer en el nombre, en las migas o entre sus sinónimos.
 * Pesa más casar con el nombre y más aún si el nombre empieza así. Sólo direcciones publicadas: un nodo que la URL no
 * sabe abrir no se ofrece.
 */
export function buscarEnPaleta(
  nodos: readonly NodoNavegacion[],
  consulta: string,
  limite = 12,
): ResultadoPaleta[] {
  const porClave = new Map(nodos.map((n) => [n.clave, n]));
  const palabras = palabrasDe(consulta);
  const puntuados: Array<{ r: ResultadoPaleta; puntos: number; orden: number }> = [];
  nodos.forEach((nodo, orden) => {
    if (!nodo.direccionPublicada) return;
    const migas = migasDe(nodo, porClave);
    const sinonimos = sinonimosDe(nodo.clave);
    let puntos = 0;
    for (const p of palabras) {
      const nombre = casa(p, nodo.label) + (plano(nodo.label).startsWith(p) ? 0.5 : 0);
      const parcial = Math.max(nombre * 2, casa(p, migas.join(" ")), casa(p, sinonimos) * 0.9);
      if (!parcial) return;
      puntos += parcial;
    }
    puntos -= migas.length * 0.1;
    puntuados.push({
      r: { clave: nodo.clave, label: nodo.label, ruta: migas.join(" › "), href: nodo.href, nivel: nodo.nivel },
      puntos,
      orden,
    });
  });
  return puntuados
    .sort((a, b) => b.puntos - a.puntos || a.orden - b.orden)
    .slice(0, limite)
    .map(({ r }) => r);
}
