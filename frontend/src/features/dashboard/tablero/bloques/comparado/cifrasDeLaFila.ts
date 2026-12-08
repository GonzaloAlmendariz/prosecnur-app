/**
 * Las cifras de una fila de cifras comparada (`FilaComparada.tsx`): cada ítem en una fila, el Total y una columna por
 * grupo. Archivo puro: lo prueba `escenas/filaMixta.test.ts`.
 *
 * De dónde sale cada cifra (decisión de Gonzalo del 2026-11-24 y revisión metodológica, M1):
 * - porcentajes y promedios de escala, del cruce de cada ítem por la pregunta de comparar (vía `items`);
 * - medias y conteos, grupo por grupo (partes `@codigo` en una fila mixta, o la vía `grupos` si ningún ítem sale del
 *   cruce).
 *
 * Si en una fila mixta las dos vías dan bases distintas para un grupo (Cruces trabaja sobre menos filas), la cabecera
 * del grupo dice el rango y la fila lleva una nota con el primer grupo en que difieren. No calcula ninguna cifra.
 */

import type { Celda, ItemDeCifra, MinimoCasos, Resultado } from "../../modelo/tipos";
import { formatoCasos, formatoEntero } from "../../modelo/formato";
import { celdaPorCodigo } from "../Cifra";
import { columnasDelCalor } from "../MapaCalor";
import type { GrupoComparado } from "./comparado";
import type { ListoPorPartes } from "./formaPorPartes";
import { claveDeGrupoEnFila } from "./porPartes";
import { esMedidaNumerica } from "../../modelo/medidaNumerica";

export type CifraDeLaFila = { c: Celda | undefined; r: Resultado };
export type FilaDeItem = { item: ItemDeCifra; total: CifraDeLaFila | null; grupos: CifraDeLaFila[] };

export type FilaComparadaLista = {
  filas: FilaDeItem[];
  grupos: GrupoComparado[];
  /** Fila mixta con bases distintas por grupo: lo dice. `null` si no. */
  notaDeBases: string | null;
};

const parteDe = (r: Resultado | null | undefined, clave: string): Resultado | null => r?.partes.find((p) => p.clave === clave)?.resultado ?? null;

/** La celda de un grupo en un ítem: la de su segmento en el cruce del ítem (C) o la de su propio resultado (F). */
function celdaDelGrupo(r: Resultado, item: ItemDeCifra, codigo: string | null, segmento: string | null): Celda | undefined {
  const delSeg = (c: Celda) => c.segmento_codigo === segmento;
  if (item.medida === "promedio" || esMedidaNumerica(item.medida) || item.medida === "conteo") return r.celdas.find(delSeg) ?? (segmento === null ? r.celdas[0] : undefined);
  return r.celdas.find((c) => c.codigo === codigo && delSeg(c)) ?? r.grupos.find((c) => c.codigo === codigo && delSeg(c));
}

/** Los grupos de una fila por ítem: los del cruce de sus ítems (sin las partes de un grupo), con el rango de bases si difieren. */
export function gruposDeLosItems(junta: Resultado, insuficiente: number): GrupoComparado[] {
  return columnasDelCalor(junta.partes.filter((p) => !p.clave.startsWith("@")))
    .filter((s) => s.base !== 0)
    .map((s) => ({ ...s, chica: s.base !== null && s.base > 0 && s.base < insuficiente }));
}

/** Con la base de un grupo pedido por su cuenta, el rango del grupo: de la menor a la mayor de las dos vías. */
function conLaOtraBase(g: GrupoComparado, otra: number | null): GrupoComparado {
  if (otra === null || g.base === null) return g;
  const hasta = g.baseHasta ?? g.base;
  const min = Math.min(g.base, otra);
  const max = Math.max(hasta, otra);
  return max === min ? g : { ...g, base: min, baseHasta: max };
}

export function filaComparada(bloque: { consulta: { items: ItemDeCifra[] } | null }, listo: ListoPorPartes, minimo: Pick<MinimoCasos, "suprimir" | "insuficiente">): FilaComparadaLista {
  const items = bloque.consulta?.items ?? [];
  const total = listo.total;
  const porItem = listo.pedido.via === "items";
  const porGrupo = new Set(listo.pedido.itemsPorGrupo ?? []);
  const deUnGrupo = (codigo: string): Resultado | null => parteDe(listo.junta, claveDeGrupoEnFila(codigo));
  const delCruce = porItem ? gruposDeLosItems(listo.junta, minimo.insuficiente) : listo.grupos;
  let notaDeBases: string | null = null;
  const grupos = !porItem || !porGrupo.size
    ? delCruce
    : delCruce.map((g) => {
        const otra = deUnGrupo(g.codigo)?.base ?? null;
        const junto = conLaOtraBase(g, otra);
        if (junto !== g && notaDeBases === null && junto.base !== null && junto.baseHasta != null) {
          notaDeBases = `En cada grupo, las cifras tienen bases distintas (de ${formatoEntero(junto.base)} a ${formatoCasos(junto.baseHasta)} en ${g.etiqueta}).`;
        }
        return junto;
      });
  const filas: FilaDeItem[] = items.map((item) => {
    const rt = parteDe(total, item.id);
    const ct = rt ? celdaPorCodigo(rt, item.codigo, minimo) : undefined;
    const codigo = ct?.codigo ?? item.codigo;
    return {
      item,
      total: rt ? { c: ct, r: rt } : null,
      grupos: grupos.map((g) => {
        const propio = !porItem || porGrupo.has(item.id);
        const deGrupo = porItem ? deUnGrupo(g.codigo) : (listo.grupos.find((x) => x.codigo === g.codigo)?.r ?? null);
        const r = propio ? parteDe(deGrupo, item.id) : parteDe(listo.junta, item.id);
        return r ? { c: celdaDelGrupo(r, item, codigo, propio ? null : g.codigo), r } : { c: undefined, r: rt ?? listo.junta };
      }),
    };
  });
  return { filas, grupos, notaDeBases };
}
