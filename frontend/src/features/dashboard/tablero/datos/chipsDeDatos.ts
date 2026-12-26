/**
 * Cifras de la cabecera de cada pestaña de Datos (`TabHeading`): lo que la pestaña decide, contado antes de abrirla.
 * Cada cifra lleva su base: "24 de 30 preguntas", no "24". Puro: lo prueba `chipsDeDatos.test.ts`.
 */

import type { TabHeadingChip } from "../../../../components/TabHeading";
import type { TableroDatosPestanaId } from "../../../../lib/navegacion/catalogos/dashboard";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { baseDelFiltro, basePredeterminada, capasDe } from "../modelo/bases";
import type { FuenteDelTablero, Tablero } from "../modelo/tipos";

export function chipsDeDatos(pestana: TableroDatosPestanaId, tablero: Tablero, fuente: FuenteDelTablero, base: string, uniones: Record<string, unknown> | null = {}): TabHeadingChip[] {
  const capas = capasDe(tablero, base);
  const total = fuente.variables.length;
  if (pestana === "preguntas") {
    const incluidas = fuente.variables.filter((v) => !capas.excluidas.includes(v.variable)).length;
    const conRotulo = fuente.variables.filter((v) => (capas.rotulos[v.variable] ?? "").trim() !== "").length;
    return [
      { id: "incluidas", label: "en el tablero", valor: formatoConteo(incluidas), base: formatoConteo(total), rank: 1 },
      { id: "rotulos", label: "con rótulo propio", valor: formatoConteo(conRotulo), base: formatoConteo(total) },
    ];
  }
  if (pestana === "filtros") {
    const predeterminada = basePredeterminada(tablero, base);
    const declarados = tablero.cortes.variables.filter((v) => baseDelFiltro(tablero, v, predeterminada) === base).length;
    return [
      { id: "filtros", label: declarados === 1 ? "filtro en la barra" : "filtros en la barra", valor: formatoConteo(declarados), rank: 1 },
    ];
  }
  if (pestana === "agrupaciones") {
    // Las suyas y las que declara Analítica, por lista de opciones. Mientras Analítica no responde no hay cifra.
    if (uniones === null) return [];
    const conGrupos = fuente.variables.filter((v) => !capas.excluidas.includes(v.variable) && ((capas.agrupaciones[v.variable] ?? []).length > 0 || (v.lista !== null && v.opciones.length > 0 && v.lista in uniones))).length;
    return [{ id: "agrupadas", label: conGrupos === 1 ? "pregunta con agrupaciones" : "preguntas con agrupaciones", valor: formatoConteo(conGrupos), rank: 1 }];
  }
  if (pestana === "minimo") {
    return [
      { id: "casos", label: fuente.casos.cuentan === 1 ? "caso en la base" : "casos en la base", valor: formatoConteo(fuente.casos.cuentan), rank: 1 },
    ];
  }
  return [];
}
