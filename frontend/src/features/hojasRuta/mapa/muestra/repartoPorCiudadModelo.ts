import type { HojasRutaEstratoMuestral } from "../../../../api/hojasRuta";
import { rotuloDeCiudad } from "../territorio/ciudades";
import type { FilaTamano } from "./motorTamano";

/**
 * Muestra con estrato provincia (ADR 0131 §1 y §1b): el reparto se lee por ciudad, que es el estrato. Cada ciudad
 * visitada con su condición (fija, o aleatoria en su macrorregión con su π), sus rutas, sus entrevistas y los
 * distritos que la visitan; las ciudades no seleccionadas van aparte, sin alarma. El margen por distrito no rige:
 * el distrito no es dominio de estimación en este diseño. Puro.
 */

export type DistritoDeCiudad = { ubigeo: string; distrito: string; entrevistas: number; rutas: number };

export type CiudadDelReparto = {
  /** Código de provincia (4 dígitos), como lo publica el motor. */
  codigo: string;
  nombre: string;
  condicion: "forzosa" | "sorteada";
  macrorregion: string;
  pi: number;
  rutas: number;
  entrevistas: number;
  /** Distritos con rutas, de más a menos. */
  distritos: DistritoDeCiudad[];
  /** Distritos confirmados de la ciudad que no reciben ruta (selección de distritos, ADR 0131 §1c). */
  sinRuta: number;
  /** Con Lima en 5 áreas: las rutas de cada área. */
  areas: Array<{ etiqueta: string; rutas: number }>;
};

export type CiudadNoVisitada = { codigo: string; nombre: string; macrorregion: string; pi: number };

export type RepartoPorCiudad = {
  fijas: CiudadDelReparto[];
  aleatorias: CiudadDelReparto[];
  noVisitadas: CiudadNoVisitada[];
  distritosConRuta: number;
};

const porRutas = (a: CiudadDelReparto, b: CiudadDelReparto) => b.rutas - a.rutas || a.nombre.localeCompare(b.nombre, "es-PE");

export function repartoPorCiudad(filas: readonly FilaTamano[], estrato: HojasRutaEstratoMuestral, entrevistasPorRuta: number): RepartoPorCiudad {
  const visitadas: CiudadDelReparto[] = [];
  const noVisitadas: CiudadNoVisitada[] = [];
  for (const c of estrato.ciudades) {
    if (c.condicion === "no_sorteada" || c.rutas <= 0) {
      noVisitadas.push({ codigo: c.ciudad, nombre: rotuloDeCiudad(c.ciudad, c.etiqueta, true), macrorregion: c.macrorregion, pi: c.pi_ciudad });
      continue;
    }
    const propias = filas.filter((f) => f.ubigeo.slice(0, 4) === c.ciudad);
    const conRuta = propias
      .filter((f) => f.nUsado > 0)
      .map((f) => ({ ubigeo: f.ubigeo, distrito: f.distrito, entrevistas: f.nUsado, rutas: entrevistasPorRuta > 0 ? f.nUsado / entrevistasPorRuta : 0 }))
      .sort((a, b) => b.entrevistas - a.entrevistas || a.distrito.localeCompare(b.distrito, "es-PE"));
    const entrevistas = conRuta.reduce((a, d) => a + d.entrevistas, 0);
    visitadas.push({
      codigo: c.ciudad,
      nombre: rotuloDeCiudad(c.ciudad, c.etiqueta, true),
      condicion: c.condicion,
      macrorregion: c.macrorregion,
      pi: c.pi_ciudad,
      rutas: c.rutas,
      // Sin el reparto por distrito del servidor (borrador), las entrevistas salen de las rutas de la ciudad.
      entrevistas: entrevistas || c.rutas * entrevistasPorRuta,
      distritos: conRuta,
      sinRuta: propias.length - conRuta.length,
      areas: estrato.estratos.filter((e) => e.estrato.startsWith(`${c.ciudad}-`)).map((e) => ({ etiqueta: e.etiqueta, rutas: e.rutas })),
    });
  }
  return {
    fijas: visitadas.filter((c) => c.condicion === "forzosa").sort(porRutas),
    aleatorias: visitadas.filter((c) => c.condicion === "sorteada").sort(porRutas),
    noVisitadas: noVisitadas.sort((a, b) => a.macrorregion.localeCompare(b.macrorregion, "es-PE") || b.pi - a.pi),
    distritosConRuta: visitadas.reduce((a, c) => a + c.distritos.length, 0),
  };
}

/** El estrato del servidor rige la vista solo si es el mismo modo de la configuración y no hay N por distrito. */
export function estratoVigente(
  estrato: HojasRutaEstratoMuestral | null | undefined,
  modo: string,
  nPorDistrito: boolean,
): HojasRutaEstratoMuestral | null {
  if (!estrato || nPorDistrito || modo === "distrito" || estrato.modo !== modo || !estrato.ciudades.length) return null;
  return estrato;
}
