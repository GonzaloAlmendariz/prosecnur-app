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

export const MAPAS_REALES = ["lima", "peru", "capital"] as const;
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

function territorioPeru(clave: "peru" | "capital", cobertura: boolean, conCasos: boolean) {
  const reparto = repartoPeru(clave);
  const areas: AreaCruda[] = Object.entries(reparto).map(([ubigeo, p]) => {
    const n = Math.round(p * CASOS_PERU);
    const etiqueta = NOMBRE_DEPTO[ubigeo] ?? ubigeo;
    const opcion = { codigo: `d${ubigeo}`, etiqueta };
    if (cobertura) {
      return { codigo: opcion.codigo, etiqueta, ubigeo, opciones: [opcion], valor: n / CASOS_PERU, n: conCasos ? n : null, base: CASOS_PERU, estado: "publicable", base_pequena: false, centro: null };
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

/** El resultado crudo (forma de R) de un mapa real y sus contornos. */
export function mapaReal(clave: MapaReal, cobertura: boolean, conCasos: boolean): { territorio: unknown; base: number; geo: GeoDelTablero; variable: string } {
  if (clave === "lima") {
    return { territorio: territorioLima(cobertura), base: geoReal.lima.cobertura.base, geo: geoDe("lima"), variable: "M5_district" };
  }
  return { territorio: territorioPeru(clave, cobertura, conCasos), base: CASOS_PERU, geo: geoDe(clave), variable: "DEP" };
}
