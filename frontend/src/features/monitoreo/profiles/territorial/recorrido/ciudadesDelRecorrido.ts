import { normalizeRouteBlockCode } from "../../../routeCoverageModel";
import type { DistritoDelCampo } from "./modeloRecorrido";

/**
 * Recorrido por GPS en un estudio de varias ciudades. A la escala de la
 * manzana no cabe el país entero: el campo se mira ciudad por ciudad (la
 * `ciudad` de la dirección, como en el mapa nacional de Hojas de ruta) y el
 * lateral lista todas las ciudades con sus UMP. Con una sola ciudad no cambia
 * nada: el campo es esa ciudad.
 */

/** Los distritos que el índice de ciudades no ubica en ninguna. */
export const CIUDAD_SIN_INDICE = "otros";

export type CiudadDelIndice = { codigo: string; nombre: string; ubigeos: readonly string[] };

export type CiudadDelRecorrido = {
  codigo: string;
  nombre: string;
  distritos: DistritoDelCampo[];
  completas: number;
  subsanadas: number;
  pendientes: number;
  sinIniciar: number;
  sinParte: number;
  total: number;
};

/**
 * Las ciudades del campo de más a menos UMP (la primera es la que se abre
 * sin `ciudad` en la dirección), cada una con sus distritos en el orden
 * recibido y la suma de sus UMP. Un distrito fuera del índice va al grupo
 * "Otros distritos", al final.
 */
export function ciudadesDelCampo(
  distritos: readonly DistritoDelCampo[],
  indice: readonly CiudadDelIndice[],
  /**
   * El rótulo de cada provincia (código de 4 dígitos) como lo dice Avance por ciudad: "Chimbote (Santa)". Una ciudad
   * de una sola provincia toma ese rótulo en el selector y en la lista; la de varias (Lima y Callao) conserva el suyo.
   */
  rotulosDeProvincia: ReadonlyMap<string, string> = new Map(),
): CiudadDelRecorrido[] {
  const ciudadDe = new Map<string, CiudadDelIndice>();
  for (const ciudad of indice) for (const ubigeo of ciudad.ubigeos) ciudadDe.set(normalizeRouteBlockCode(ubigeo), ciudad);
  const porCodigo = new Map<string, CiudadDelRecorrido>();
  for (const distrito of distritos) {
    const ciudad = ciudadDe.get(normalizeRouteBlockCode(distrito.ubigeo));
    const codigo = ciudad?.codigo ?? CIUDAD_SIN_INDICE;
    const actual = porCodigo.get(codigo)
      ?? { codigo, nombre: ciudad?.nombre ?? "Otros distritos", distritos: [], completas: 0, subsanadas: 0, pendientes: 0, sinIniciar: 0, sinParte: 0, total: 0 };
    actual.distritos.push(distrito);
    actual.completas += distrito.completas;
    actual.subsanadas += distrito.subsanadas;
    actual.pendientes += distrito.pendientes;
    actual.sinIniciar += distrito.sinIniciar;
    actual.sinParte += distrito.sinParte;
    actual.total += distrito.total;
    porCodigo.set(codigo, actual);
  }
  for (const ciudad of porCodigo.values()) {
    if (ciudad.codigo === CIUDAD_SIN_INDICE) continue;
    const provincias = provinciasDe(ciudad);
    const rotulo = provincias.size === 1 ? rotulosDeProvincia.get([...provincias][0]) : undefined;
    if (rotulo) ciudad.nombre = rotulo;
  }
  return [...porCodigo.values()].sort((a, b) => Number(a.codigo === CIUDAD_SIN_INDICE) - Number(b.codigo === CIUDAD_SIN_INDICE)
    || b.total - a.total
    || a.nombre.localeCompare(b.nombre, "es"));
}

/**
 * La ciudad que se mira, o `null` con una sola ciudad. Dentro de un distrito
 * o de una UMP manda su ciudad (un enlace a un distrito de Piura no abre
 * Lima); en el campo, la de la dirección si es del estudio; si no, la
 * primera.
 */
export function ciudadVigente(ciudades: readonly CiudadDelRecorrido[], pedida: string | null, ubigeoAbierto: string | null): CiudadDelRecorrido | null {
  if (ciudades.length < 2) return null;
  if (ubigeoAbierto) {
    const clave = normalizeRouteBlockCode(ubigeoAbierto);
    const propia = ciudades.find((ciudad) => ciudad.distritos.some((distrito) => normalizeRouteBlockCode(distrito.ubigeo) === clave));
    if (propia) return propia;
  }
  return ciudades.find((ciudad) => ciudad.codigo === pedida) ?? ciudades[0];
}

function provinciasDe(ciudad: Pick<CiudadDelRecorrido, "distritos">): Set<string> {
  return new Set(ciudad.distritos.map((distrito) => normalizeRouteBlockCode(distrito.ubigeo).slice(0, 4)).filter((codigo) => /^\d{4}$/.test(codigo)));
}

/**
 * Cuántas provincias tiene el campo (el estrato del diseño): Lima y Callao comparten una entrada del selector, una
 * ciudad, pero son dos provincias. Con las ciudades, va en "225 UMP en 11 ciudades (12 provincias)", la regla de
 * Hojas de ruta (`textoDeCiudades`).
 */
export function cuantasProvincias(ciudades: readonly CiudadDelRecorrido[]): number {
  return ciudades.reduce((total, ciudad) => total + Math.max(1, provinciasDe(ciudad).size), 0);
}

/** "1 distrito", "12 distritos". */
export function textoDeDistritos(n: number, fmt: (valor: number) => string): string {
  return `${fmt(n)} ${n === 1 ? "distrito" : "distritos"}`;
}
