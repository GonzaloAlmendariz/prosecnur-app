import type { HojasRutaCiudadCondicion, HojasRutaEstratoMuestral, HojasRutaSampleSizeDistrictRow } from "../../../../api/hojasRuta";

/**
 * El diseño muestral en el atlas de Territorio (ADR 0131 §1b): qué ciudad entra fija, cuál salió aleatoria en su
 * macrorregión y cuál no se visita. Las cifras salen del último tamaño calculado en R (`estrato_muestral`); el
 * atlas agrupa algunas provincias en una sola ciudad (Lima y Callao), que toma la condición más fuerte y suma sus
 * rutas. `conteo` va por provincia, que es la unidad del diseño; `ciudades`, por entrada del mapa. Puro.
 */

export type CondicionAtlas = "fija" | "aleatoria" | "no-seleccionada";

export type CiudadDelDiseno = {
  condicion: CondicionAtlas;
  rutas: number;
  /** La mayor π de sus provincias. */
  pi: number;
  macrorregion: string;
  /** Provincias del diseño que caen en esta ciudad del atlas. */
  provincias: number;
};

export type DisenoDelAtlas = {
  porCiudad: ReadonlyMap<string, CiudadDelDiseno>;
  /** Provincias por condición (la unidad del diseño). */
  conteo: Record<CondicionAtlas, number>;
  /**
   * Ciudades del atlas por condición: una entrada del mapa cada una (Lima y Callao es una, con dos provincias). Es la
   * cifra de la leyenda, del encabezado y de los grupos, para que sumen lo mismo que el mapa.
   */
  ciudades: Record<CondicionAtlas, number>;
  rutas: number;
  /** Distritos con al menos una ruta; null sin el reparto por distrito. */
  distritosConRuta: number | null;
};

const CONDICION: Record<HojasRutaCiudadCondicion, CondicionAtlas> = { forzosa: "fija", sorteada: "aleatoria", no_sorteada: "no-seleccionada" };
const FUERZA: Record<CondicionAtlas, number> = { fija: 2, aleatoria: 1, "no-seleccionada": 0 };

type CiudadDelIndice = { codigo: string; ubigeos: readonly string[] };

export function disenoDelAtlas(
  estrato: HojasRutaEstratoMuestral | null | undefined,
  ciudades: readonly CiudadDelIndice[],
  filas: readonly Pick<HojasRutaSampleSizeDistrictRow, "n_used">[] = [],
): DisenoDelAtlas | null {
  if (!estrato?.ciudades.length) return null;
  const porCiudad = new Map<string, CiudadDelDiseno>();
  const conteo: Record<CondicionAtlas, number> = { fija: 0, aleatoria: 0, "no-seleccionada": 0 };
  for (const c of estrato.ciudades) {
    const condicion = c.rutas > 0 ? CONDICION[c.condicion] : "no-seleccionada";
    conteo[condicion] += 1;
    const atlas = ciudades.find((x) => x.ubigeos.some((u) => u.startsWith(c.ciudad)))?.codigo ?? c.ciudad;
    const previa = porCiudad.get(atlas);
    porCiudad.set(atlas, previa ? {
      condicion: FUERZA[condicion] > FUERZA[previa.condicion] ? condicion : previa.condicion,
      rutas: previa.rutas + c.rutas,
      pi: Math.max(previa.pi, c.pi_ciudad),
      macrorregion: previa.macrorregion || c.macrorregion,
      provincias: previa.provincias + 1,
    } : { condicion, rutas: c.rutas, pi: c.pi_ciudad, macrorregion: c.macrorregion, provincias: 1 });
  }
  const ciudadesPorCondicion: Record<CondicionAtlas, number> = { fija: 0, aleatoria: 0, "no-seleccionada": 0 };
  for (const ciudad of porCiudad.values()) ciudadesPorCondicion[ciudad.condicion] += 1;
  return {
    porCiudad,
    conteo,
    ciudades: ciudadesPorCondicion,
    rutas: estrato.ciudades.reduce((a, c) => a + c.rutas, 0),
    distritosConRuta: filas.length ? filas.filter((f) => f.n_used > 0).length : null,
  };
}

const ORDEN_MACRO = ["norte", "centro", "sur", "oriente"];

/** Las ciudades del atlas agrupadas por macrorregión; dentro, fijas, aleatorias y no seleccionadas, de más a menos rutas. */
export function gruposPorMacrorregion<T extends { codigo: string; poblacion: number }>(ciudades: readonly T[], diseno: DisenoDelAtlas): Array<{ macrorregion: string; ciudades: T[] }> {
  const grupos = new Map<string, T[]>();
  for (const c of ciudades) {
    const d = diseno.porCiudad.get(c.codigo);
    if (!d) continue;
    grupos.set(d.macrorregion, [...(grupos.get(d.macrorregion) ?? []), c]);
  }
  const de = (c: T) => diseno.porCiudad.get(c.codigo) as CiudadDelDiseno;
  return [...grupos.entries()]
    .sort(([a], [b]) => (ORDEN_MACRO.indexOf(a) + 1 || 99) - (ORDEN_MACRO.indexOf(b) + 1 || 99) || a.localeCompare(b))
    .map(([macrorregion, cs]) => ({
      macrorregion,
      ciudades: [...cs].sort((a, b) => FUERZA[de(b).condicion] - FUERZA[de(a).condicion] || de(b).rutas - de(a).rutas || b.poblacion - a.poblacion),
    }));
}
