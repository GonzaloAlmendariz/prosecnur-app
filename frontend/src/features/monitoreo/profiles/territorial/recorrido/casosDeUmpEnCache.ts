import { getMonitoreoTerritorialCasosUmp, type CasosDeUmp } from "../../../../../api/monitoreoCasosUmp";

/**
 * Los casos de una UMP, pedidos una sola vez por UMP y corte. Al entrar a una
 * UMP del recorrido, `casos-ump` salía cuatro veces o más seguidas: el efecto
 * se monta dos veces en desarrollo y vuelve a correr cuando cambia el corte o
 * el panel se vuelve a montar. Aquí la misma UMP y el mismo corte comparten
 * la promesa en vuelo y el resultado por `VIGENCIA_MS`; un error no se guarda,
 * así el siguiente intento vuelve a pedir.
 *
 * API:
 * - `pedirCasosDeUmp(ump, version, pedir?)`: la promesa compartida.
 * - `casosEnCache(ump, version)`: el resultado ya llegado, o `null`.
 * - `vaciarCasosDeUmp()`: para los tests.
 */

/** Cuánto vale un resultado ya llegado: lo bastante para volver a la UMP sin pedirla, no tanto como para tapar otro proyecto. */
export const VIGENCIA_MS = 60_000;
const MAXIMO_DE_ENTRADAS = 24;

type Entrada = { promesa: Promise<CasosDeUmp>; datos: CasosDeUmp | null; hasta: number };

const cache = new Map<string, Entrada>();

const claveDe = (ump: string, version: string) => `${ump}\u0000${version}`;

function vigente(clave: string, ahora: number): Entrada | null {
  const entrada = cache.get(clave);
  if (!entrada) return null;
  if (entrada.datos && entrada.hasta < ahora) {
    cache.delete(clave);
    return null;
  }
  return entrada;
}

export function pedirCasosDeUmp(
  ump: string,
  version: string,
  pedir: (ump: string) => Promise<CasosDeUmp> = getMonitoreoTerritorialCasosUmp,
  ahora: () => number = Date.now,
): Promise<CasosDeUmp> {
  const clave = claveDe(ump, version);
  const previa = vigente(clave, ahora());
  if (previa) return previa.promesa;
  const promesa = pedir(ump);
  const entrada: Entrada = { promesa, datos: null, hasta: Infinity };
  cache.set(clave, entrada);
  promesa.then(
    (datos) => {
      if (cache.get(clave) !== entrada) return;
      entrada.datos = datos;
      entrada.hasta = ahora() + VIGENCIA_MS;
    },
    () => {
      if (cache.get(clave) === entrada) cache.delete(clave);
    },
  );
  while (cache.size > MAXIMO_DE_ENTRADAS) {
    const primera = cache.keys().next().value;
    if (primera === undefined) break;
    cache.delete(primera);
  }
  return promesa;
}

export function casosEnCache(ump: string, version: string, ahora: number = Date.now()): CasosDeUmp | null {
  return vigente(claveDe(ump, version), ahora)?.datos ?? null;
}

export function vaciarCasosDeUmp() {
  cache.clear();
}
