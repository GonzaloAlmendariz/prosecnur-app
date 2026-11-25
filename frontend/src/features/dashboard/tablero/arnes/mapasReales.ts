/**
 * Mapas del arnés con contornos reales (2026-11-24, segunda pasada de los mapas): la cuadrícula sintética no muestra
 * rótulos que se pisan, áreas diminutas ni contexto alrededor. Contornos de `geoReal.json`, simplificados para que el
 * archivo quede chico (unos 40 kB):
 *
 * - `lima`: los distritos de Lima del paquete del proyecto de referencia anonimizado `acnur_acg` (`recursos/geo.json`,
 *   IMP PlanMet 2040), con los casos de su mapa de cobertura (`datos/p_mapa/todos.json`). El mapa de resultado usa las
 *   bases por distrito de ese paquete, junta Chorrillos y Ate (Vitarte) en un área como lo hace el motor y lleva una
 *   cifra sintética.
 * - `peru`: los 25 departamentos (Natural Earth, dominio público; `api/inst/cartografia/peru_departamentos.geojson`),
 *   con una cifra sintética concentrada: Lima con más del 60 %, veinte con menos del 5 % y cuatro sin casos.
 * - `capital`: los mismos departamentos con el Callao, un área diminuta, en el primer lugar.
 *
 * El orden, las cuentas y el umbral se arman con la regla del motor (`dashboard_tablero_geo_areas.R`). Solo lo importa
 * el arnés de desarrollo; no entra en la app ni en el visor.
 */

import type { GeoDelTablero } from "../modelo/geo";
import { normalizarGeo } from "../modelo/geo";
import geoReal from "./geoReal.json";

export const MAPAS_REALES = ["lima", "peru", "capital", "metropoli"] as const;
export type MapaReal = (typeof MAPAS_REALES)[number];

type AreaCruda = {
  codigo: string;
  etiqueta: string;
  ubigeo: string;
  opciones: { codigo: string; etiqueta: string }[];
  valor: number | null;
  n: number | null;
  base: number | null;
  estado: string;
  base_pequena: boolean;
  centro: [number, number] | null;
};

/** Casos de la base del estudio de departamentos (sintética). */
const CASOS_PERU = 400;
const UMBRAL = 30;

/** Orden de la lista y cuentas con la regla del motor: base suficiente, base pequeña, sin cifra; de mayor a menor. */
function ordenYCuentas(areas: AreaCruda[], fuera: number) {
  const grupo = (a: AreaCruda) => (a.valor === null ? 3 : a.base_pequena ? 2 : 1);
  const ordenadas = areas
    .map((a, i) => ({ a, i }))
    .sort((x, y) => grupo(x.a) - grupo(y.a) || (y.a.valor ?? 0) - (x.a.valor ?? 0) || x.i - y.i)
    .map(({ a }, k) => ({ ...a, orden: k + 1 }));
  const opciones = areas.reduce((s, a) => s + a.opciones.length, 0);
  return {
    areas: ordenadas,
    cuentas: {
      opciones: opciones + fuera,
      opciones_en_mapa: opciones,
      opciones_fuera: fuera,
      areas_territorio: areas.length,
      areas_dibujadas: areas.length,
      areas_con_casos: areas.filter((a) => a.estado !== "sin_casos" && (a.base ?? 0) > 0).length,
      areas_con_cifra: areas.filter((a) => a.valor !== null).length,
      areas_base_pequena: areas.filter((a) => a.base_pequena).length,
    },
  };
}

function geoDe(clave: MapaReal): GeoDelTablero {
  return normalizarGeo(clave === "lima" ? geoReal.lima.geo : geoReal.peru.geo);
}

const NOMBRE_DEPTO: Readonly<Record<string, string>> = geoReal.peru.etiquetas;

/** Reparto sintético de la muestra por departamento: proporción por ubigeo, la mayor primero. */
function repartoPeru(clave: "peru" | "capital"): Record<string, number> {
  if (clave === "peru") {
    // Lima con el 62 %, veinte con menos del 5 % y cuatro sin casos (Madre de Dios, Moquegua, Pasco y Tumbes).
    const bajos = ["04", "13", "14", "20", "06", "12", "08", "11", "02", "21", "05", "10", "22", "23", "03", "25", "16", "01", "09", "07"];
    const pesos = bajos.map((_, i) => 1 / (i + 2.2));
    const suma = pesos.reduce((a, b) => a + b, 0);
    return { "15": 0.62, ...Object.fromEntries(bajos.map((u, i) => [u, (pesos[i] / suma) * 0.38])), "17": 0, "18": 0, "19": 0, "24": 0 };
  }
  // El Callao, diminuto, en el primer lugar; Lima después y las demás repartidas, con dos sin casos.
  const resto = ["04", "13", "14", "20", "06", "12", "08", "11", "02", "21", "05", "10", "22", "23", "03", "25", "16", "01", "09", "18", "19"];
  const pesos = resto.map((_, i) => 1 / (i + 1.5));
  const suma = pesos.reduce((a, b) => a + b, 0);
  return { "07": 0.41, "15": 0.24, ...Object.fromEntries(resto.map((u, i) => [u, (pesos[i] / suma) * 0.35])), "17": 0, "24": 0 };
}

/** Cifra sintética de un resultado por área (de 0.2 a 0.8), estable por ubigeo. */
const cifraDe = (ubigeo: string) => Math.round((0.2 + ((Number(ubigeo) * 37) % 60) / 100) * 1000) / 1000;

function territorioPeru(clave: "peru" | "capital", cobertura: boolean, conCasos: boolean, filtrado = false) {
  const reparto = repartoPeru(clave);
  // Con el filtro del lector, algo menos de la mitad de los casos: las áreas chicas quedan en cero o en base pequeña.
  const total = filtrado ? Math.round(CASOS_PERU * 0.44) : CASOS_PERU;
  const areas: AreaCruda[] = Object.entries(reparto).map(([ubigeo, p], i) => {
    const bruto = p * total;
    const n = filtrado && bruto < 3 && i % 2 ? 0 : Math.round(bruto);
    const etiqueta = NOMBRE_DEPTO[ubigeo] ?? ubigeo;
    const opcion = { codigo: `d${ubigeo}`, etiqueta };
    if (cobertura) {
      return { codigo: opcion.codigo, etiqueta, ubigeo, opciones: [opcion], valor: n / total, n: conCasos ? n : null, base: total, estado: "publicable", base_pequena: false, centro: null };
    }
    // El resultado se pregunta a una muestra diez veces mayor: la mayoría con base suficiente y las más chicas con
    // base pequeña.
    const base = n * 10;
    const sinCasos = base === 0;
    return {
      codigo: opcion.codigo,
      etiqueta,
      ubigeo,
      opciones: [opcion],
      valor: sinCasos ? null : cifraDe(ubigeo),
      n: null,
      base,
      estado: sinCasos ? "sin_casos" : "publicable",
      base_pequena: !sinCasos && base < UMBRAL,
      centro: null,
    };
  });
  const { areas: ordenadas, cuentas } = ordenYCuentas(areas, 1);
  return {
    variable: "DEP",
    nivel: "departamento",
    cifra: cobertura ? { tipo: "cobertura" } : { tipo: "codigo", codigo: "1" },
    areas: ordenadas,
    sin_area: [{ codigo: "ext", etiqueta: "En el extranjero", ubigeo: null, motivo: "sin_ubigeo" }],
    umbral: UMBRAL,
    cuentas,
  };
}

function territorioLima(cobertura: boolean) {
  const cob = geoReal.lima.cobertura.territorio;
  if (cobertura) {
    const areas: AreaCruda[] = cob.areas.map((a) => ({
      codigo: a.codigo,
      etiqueta: a.etiqueta,
      ubigeo: a.ubigeo,
      opciones: [{ codigo: a.codigo, etiqueta: a.etiqueta }],
      valor: a.valor,
      n: null,
      base: a.base,
      estado: a.estado,
      base_pequena: false,
      centro: a.centro.length === 2 ? [a.centro[0], a.centro[1]] : null,
    }));
    const { areas: ordenadas, cuentas } = ordenYCuentas(areas, 0);
    return { variable: "M5_district", nivel: "distrito", cifra: { tipo: "cobertura" }, areas: ordenadas, sin_area: [], umbral: UMBRAL, cuentas };
  }
  // Resultado: las bases del paquete, Chorrillos y Ate (Vitarte) en una sola área (se suman casos y base, no
  // porcentajes) y San Martín de Porres fuera del mapa, como en el ejemplo del motor. Umbral 215: dos de base pequeña.
  const bases: Record<string, number> = geoReal.lima.bases;
  const de = (codigo: string) => cob.areas.find((a) => a.codigo === codigo);
  const simple = (codigo: string, valor: number): AreaCruda => {
    const a = de(codigo);
    const base = bases[codigo] ?? 0;
    return {
      codigo,
      etiqueta: a?.etiqueta ?? codigo,
      ubigeo: a?.ubigeo ?? "",
      opciones: [{ codigo, etiqueta: a?.etiqueta ?? codigo }],
      valor,
      n: null,
      base,
      estado: "publicable",
      base_pequena: base < 215,
      centro: a && a.centro.length === 2 ? [a.centro[0], a.centro[1]] : null,
    };
  };
  const ate = de("ate");
  const juntas: AreaCruda = {
    codigo: "chorrillos",
    etiqueta: "Chorrillos y Ate (Vitarte)",
    ubigeo: ate?.ubigeo ?? "150103",
    opciones: [
      { codigo: "chorrillos", etiqueta: "Chorrillos" },
      { codigo: "ate", etiqueta: "Ate (Vitarte)" },
    ],
    valor: 0.1854,
    n: null,
    base: (bases.chorrillos ?? 0) + (bases.ate ?? 0),
    estado: "publicable",
    base_pequena: false,
    centro: ate && ate.centro.length === 2 ? [ate.centro[0], ate.centro[1]] : null,
  };
  const areas = [juntas, simple("sjl", 0.2412), simple("olivos", 0.3126), simple("sjm", 0.1371)];
  const { areas: ordenadas, cuentas } = ordenYCuentas(areas, 1);
  return {
    variable: "M5_district",
    nivel: "distrito",
    cifra: { tipo: "codigo", codigo: "1" },
    areas: ordenadas,
    sin_area: [{ codigo: "smp", etiqueta: "San Martín de Porres", ubigeo: null, motivo: "sin_ubigeo" }],
    umbral: 215,
    cuentas,
  };
}

/**
 * `metropoli` (tercera pasada de los mapas, 2026-11-25): los 43 distritos de Lima Metropolitana del estudio y los siete
 * del Callao como contexto, porque el Callao vive en otra pregunta. Reparto sintético de 400 casos con 379 en Lima,
 * concentrado en los distritos chicos del centro (Pueblo Libre, San Miguel, Lima, Jesús María), que es donde los
 * contornos se vuelven ilegibles; varios distritos sin casos. El resultado lleva la base de cada distrito, la mayoría
 * por debajo de 30 casos. Con `filtrado`, los casos bajan a algo menos de la mitad, como con un filtro del lector.
 */
const PESOS_METROPOLI: Readonly<Record<string, readonly [string, number]>> = {
  "150121": ["Pueblo Libre", 52],
  "150136": ["San Miguel", 47],
  "150101": ["Lima", 38],
  "150135": ["San Martín de Porres", 31],
  "150140": ["Santiago de Surco", 24],
  "150113": ["Jesús María", 21],
  "150117": ["Los Olivos", 19],
  "150120": ["Magdalena del Mar", 16],
  "150130": ["San Borja", 14],
  "150131": ["San Isidro", 13],
  "150116": ["Lince", 12],
  "150122": ["Miraflores", 11],
  "150105": ["Breña", 10],
  "150141": ["Surquillo", 9],
  "150110": ["Comas", 8],
  "150114": ["La Molina", 8],
  "150132": ["San Juan de Lurigancho", 7],
  "150103": ["Ate", 6],
  "150104": ["Barranco", 5],
  "150112": ["Independencia", 5],
  "150115": ["La Victoria", 4],
  "150128": ["Rímac", 4],
  "150108": ["Chorrillos", 4],
  "150133": ["San Juan de Miraflores", 3],
  "150142": ["Villa El Salvador", 3],
  "150143": ["Villa María del Triunfo", 2],
  "150137": ["Santa Anita", 2],
  "150134": ["San Luis", 2],
  "150111": ["El Agustino", 2],
  "150106": ["Carabayllo", 2],
  "150125": ["Puente Piedra", 2],
  "150102": ["Ancón", 1],
  "150107": ["Chaclacayo", 1],
  "150119": ["Lurín", 1],
  "150123": ["Pachacámac", 1],
  "150109": ["Cieneguilla", 0],
  "150118": ["Lurigancho", 0],
  "150126": ["Punta Hermosa", 0],
  "150127": ["Punta Negra", 0],
  "150139": ["Santa Rosa", 0],
};
const CASOS_METROPOLI = 400;
const EN_LIMA_METROPOLI = 379;

function geoMetropoli(): GeoDelTablero {
  const g = geoDe("lima");
  return { ...g, areas: g.areas.map((a) => (PESOS_METROPOLI[a.ubigeo] ? { ...a, estudio: true, codigo: `m${a.ubigeo}` } : { ...a, estudio: false, codigo: null })) };
}

function territorioMetropoli(cobertura: boolean, conCasos: boolean, filtrado: boolean) {
  const suma = Object.values(PESOS_METROPOLI).reduce((s, [, p]) => s + p, 0);
  const total = filtrado ? Math.round(EN_LIMA_METROPOLI * 0.44) : EN_LIMA_METROPOLI;
  const areas: AreaCruda[] = Object.entries(PESOS_METROPOLI).map(([ubigeo, [etiqueta, peso]], i) => {
    const bruto = (peso / suma) * total;
    // Con el filtro, los distritos de pocos casos quedan en cero uno de cada dos.
    const n = filtrado && bruto < 2 && i % 2 ? 0 : Math.round(bruto);
    const codigo = `m${ubigeo}`;
    const opcion = { codigo, etiqueta };
    if (cobertura) {
      return { codigo, etiqueta, ubigeo, opciones: [opcion], valor: n / total, n: conCasos ? n : null, base: total, estado: n === 0 ? "sin_casos" : "publicable", base_pequena: false, centro: null };
    }
    const sinCasos = n === 0;
    return {
      codigo,
      etiqueta,
      ubigeo,
      opciones: [opcion],
      valor: sinCasos ? null : Math.round((0.35 + ((Number(ubigeo) * 29) % 50) / 100) * 1000) / 1000,
      n: null,
      base: n,
      estado: sinCasos ? "sin_casos" : "publicable",
      base_pequena: !sinCasos && n < UMBRAL,
      centro: null,
    };
  });
  const { areas: ordenadas, cuentas: deAreas } = ordenYCuentas(areas, 0);
  // Los casos del mapa como los publica el motor: 400 en la base, 379 en Lima Metropolitana y 21 sin respuesta en la
  // pregunta del distrito (con el filtro, su parte). Aquí se escriben; el bloque no los calcula.
  const deLaBase = filtrado ? Math.round(CASOS_METROPOLI * 0.44) : CASOS_METROPOLI;
  const cuentas = {
    ...deAreas,
    casos_total: deLaBase,
    casos_en_mapa: total,
    casos_fuera: deLaBase - total,
    casos_fuera_por_motivo: [
      { motivo: "sin_respuesta", casos: deLaBase - total, estado: "publicable" },
      { motivo: "sin_ubigeo", casos: 0, estado: "publicable" },
      { motivo: "sin_poligono", casos: 0, estado: "publicable" },
    ],
  };
  return { variable: "DIST_LIMA", nivel: "distrito", cifra: cobertura ? { tipo: "cobertura" } : { tipo: "codigo", codigo: "1" }, areas: ordenadas, sin_area: [], umbral: UMBRAL, cuentas };
}

/** El resultado crudo (forma de R) de un mapa real y sus contornos. */
export function mapaReal(clave: MapaReal, cobertura: boolean, conCasos: boolean, filtrado = false): { territorio: unknown; base: number; geo: GeoDelTablero; variable: string; casosDelEstudio?: number } {
  if (clave === "lima") {
    return { territorio: territorioLima(cobertura), base: geoReal.lima.cobertura.base, geo: geoDe("lima"), variable: "M5_district" };
  }
  if (clave === "metropoli") {
    const t = territorioMetropoli(cobertura, conCasos, filtrado);
    return { territorio: t, base: filtrado ? Math.round(EN_LIMA_METROPOLI * 0.44) : EN_LIMA_METROPOLI, geo: geoMetropoli(), variable: "DIST_LIMA", casosDelEstudio: filtrado ? Math.round(CASOS_METROPOLI * 0.44) : CASOS_METROPOLI };
  }
  return { territorio: territorioPeru(clave, cobertura, conCasos, filtrado), base: filtrado ? Math.round(CASOS_PERU * 0.44) : CASOS_PERU, geo: geoDe(clave), variable: "DEP" };
}
