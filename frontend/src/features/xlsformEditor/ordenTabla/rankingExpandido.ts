// Ranking ya expandido en filas (decisión de Gonzalo del 2026-12-02: "una pregunta, Excel intacto"). Un XLSForm que
// trae la tabla de lugares escrita fila por fila, como la Encuesta de medios de la DCI, se lee como UNA pregunta de
// ranking en el Constructor, Filtros, Mapa y Resumen; las filas no se tocan. Mismos criterios que
// `xlsform_orden_tabla_reconocer` (api/R/xlsform_orden_tabla.R):
//   - `pX` select_multiple;
//   - el grupo `pX_orden` (field-list) con `pX_cab` (select_one, apariencia label) y un `pX_l<código>` select_one por
//     opción, todos de la misma lista de lugares;
//   - alrededor, filas contiguas del bloque: `pX_otro`, `pX_nota`, `pX_pie`, `pX_m<n>`, `pX_v<n>` y los puestos
//     `pX_1ra`, `pX_2da`…
// Lo que no calza se queda suelto, como hoy: no se agrupa a medias.

import { parseType } from "../parsing/parseType";
import { rowToRecord } from "../parsing/sheetUtils";
import type { XlsformEditorWorkbook } from "../types";

const PUESTOS = ["1ra", "2da", "3ra", "4ta", "5ta", "6ta", "7ma", "8va", "9na", "10ma"];
const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export type RankingExpandido = {
  /** Nombre de la selección (`p2`). */
  nombre: string;
  /** Fila de la selección: la pregunta que representa al ranking. */
  fila: number;
  /** Lista de las opciones que se ordenan. */
  lista: string;
  /** Lista de los lugares (`lugares5`). */
  listaLugares: string;
  /** Cuántos lugares hay. */
  lugares: number;
  /** Códigos de las opciones que entran a la grilla, en orden. */
  ordenables: string[];
  /** Filas del bloque sin la selección, en orden (otro, nota, grupo, cabecera, una por opción, puestos…). */
  filasTecnicas: number[];
  /** Fila de cada opción en la grilla (`pX_l<código>`). */
  filasLugar: number[];
  /** Nombres de los puestos (`p2_1ra`…): qué opción quedó en cada lugar. */
  puestos: string[];
  /** Si trae `pX_otro`, el texto de la opción que lo pide. */
  conOtro: boolean;
};

type Fila = { i: number; name: string; base: string; lista: string; appearance: string };

export function leerRankingsExpandidos(wb: Pick<XlsformEditorWorkbook, "survey" | "choices"> | null): RankingExpandido[] {
  if (!wb) return [];
  const filas: Fila[] = wb.survey.rows.map((_, i) => {
    const r = rowToRecord(wb.survey, i);
    const t = parseType(r.type ?? "");
    return { i, name: (r.name ?? "").trim(), base: t.base, lista: t.listName ?? "", appearance: (r.appearance ?? "").toLowerCase() };
  });
  const lugaresDe = (lista: string) => wb.choices.rows.filter((_, k) => (rowToRecord(wb.choices, k).list_name ?? "").trim() === lista).length;
  const out: RankingExpandido[] = [];
  for (const g of filas) {
    if (g.base !== "begin_group" || !g.name.endsWith("_orden") || !g.appearance.includes("field-list")) continue;
    const x = g.name.slice(0, -"_orden".length);
    const r0 = [...filas].reverse().find((f) => f.i < g.i && f.name === x && f.base === "select_multiple");
    const fin = filas.find((f) => f.i > g.i && f.base === "end_group");
    if (!r0 || !fin) continue;
    const dentro = filas.slice(g.i + 1, fin.i);
    if (dentro.length < 2) continue;
    const [cab, ...lugar] = dentro as [Fila, ...Fila[]];
    const rxLugar = new RegExp(`^${escapar(x)}_l(.+)$`);
    const ok = cab.name === `${x}_cab` && cab.base === "select_one" && /\blabel\b/.test(cab.appearance)
      && lugar.every((f) => f.base === "select_one" && f.lista === cab.lista && rxLugar.test(f.name));
    if (!ok) continue;
    const ordenables = lugar.map((f) => rxLugar.exec(f.name)![1]!);
    const rxPuesto = new RegExp(`^${escapar(x)}_(${PUESTOS.join("|")})$`);
    const propios = new Set([...["_otro", "_nota", "_orden", "_cab", "_pie"].map((s) => x + s), ...ordenables.map((c) => `${x}_l${c}`)]);
    const delBloque = (f: Fila) =>
      (!f.name ? f.base === "end_group" && f.i === fin.i : propios.has(f.name) || new RegExp(`^${escapar(x)}_[mv][0-9]+$`).test(f.name) || rxPuesto.test(f.name));
    let ultima = r0.i;
    while (ultima + 1 < filas.length && delBloque(filas[ultima + 1]!)) ultima++;
    if (ultima < fin.i) continue;
    const tecnicas = filas.slice(r0.i + 1, ultima + 1);
    out.push({
      nombre: x,
      fila: r0.i,
      lista: r0.lista,
      listaLugares: cab.lista,
      lugares: lugaresDe(cab.lista) || tecnicas.filter((f) => rxPuesto.test(f.name)).length,
      ordenables,
      filasTecnicas: tecnicas.map((f) => f.i),
      filasLugar: lugar.map((f) => f.i),
      puestos: tecnicas.filter((f) => rxPuesto.test(f.name)).map((f) => f.name),
      conOtro: tecnicas.some((f) => f.name === `${x}_otro`),
    });
  }
  return out;
}
