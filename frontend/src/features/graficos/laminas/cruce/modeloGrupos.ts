// «Dividir por» con sus grupos (oleada I2, ítem 7), sin React. Elegido el cruce, cada grupo es una barra del gráfico (una
// fila del detalle del motor, con su base exacta: pesos y filtros). Un grupo con menos de POCOS_CASOS casos se marca:
// su porcentaje se lee con cautela y el analista decide si lo excluye.

import type { DetalleCifras } from "../../../../api/graficosCifras";
import { parteDeFila } from "../editorGrafico/clavesDeBarra";
import { gruposDibujados, type BarraDibujada } from "../editorGrafico/graficoEnEdicion";
import { nDeBase } from "../cifrasInspector/modeloCifras";

export const POCOS_CASOS = 30;

/** Los args de «Dividir por» bajo los que van los grupos. */
export const ARGS_CRUCE: ReadonlySet<string> = new Set(["cruces", "cruce"]);

export type Grupo = { clave: string; rotulo: string; n: number | null; pocos: boolean };

/** Los grupos del gráfico (sin la barra del total); vacío si el detalle no trae una barra por grupo. */
export function gruposDe(det: DetalleCifras | null): Grupo[] {
  if (!det) return [];
  const filas = det.filas.filter((f) => !f.esTotal);
  if (filas.length < 2) return [];
  return filas.map((f) => {
    const n = nDeBase(f.base);
    return { clave: f.clave, rotulo: f.rotulo, n, pocos: n !== null && n < POCOS_CASOS };
  });
}

/** Lo guardado en `excluir_grupos`, sin partir por comas: un rótulo puede llevarlas. */
export function gruposExcluidos(guardado: unknown): string[] {
  const lista = (Array.isArray(guardado) ? guardado : typeof guardado === "string" && guardado.trim() ? [guardado] : [])
    .map((v) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "")).filter(Boolean);
  return [...new Set(lista)];
}

export type GrupoConEstado = Grupo & { excluido: boolean };

/** Los grupos dibujados y los excluidos, en el orden en que se vieron. R7-16: un excluido se guarda por su rótulo; un plan
 *  antiguo con códigos se reconoce por la clave del grupo. */
export function conExcluidos(grupos: readonly Grupo[], excluidos: readonly string[], vistos: readonly Grupo[]): GrupoConEstado[] {
  const fuera = (g: Grupo) => excluidos.includes(g.rotulo) || excluidos.includes(g.clave);
  const lista = new Map<string, GrupoConEstado>();
  const poner = (g: Grupo) => lista.set(g.rotulo, { clave: g.clave, rotulo: g.rotulo, n: g.n, pocos: g.pocos, excluido: fuera(g) });
  for (const g of vistos) if (fuera(g) || grupos.some((x) => x.rotulo === g.rotulo)) poner(g);
  for (const g of grupos) poner(g);
  const conocidos = [...lista.values()];
  for (const e of excluidos) if (!conocidos.some((g) => g.rotulo === e || g.clave === e)) poner({ clave: e, rotulo: e, n: null, pocos: false });
  return [...lista.values()];
}

/** Los grupos de un bloque dividido por una variable, de las barras que la lámina dibuja. Con varias preguntas cada grupo
 *  tiene una base por pregunta: sus casos se dicen solo si son los mismos en todas. */
export function gruposDelBloque(barras: ReadonlyMap<string, BarraDibujada>, bloque: number, refs: readonly string[]): Grupo[] {
  const { columnas } = gruposDibujados(barras, bloque, refs);
  return columnas.map(({ id, rotulo }) => {
    const bases = new Set([...barras.values()].filter((b) => b.bloque === bloque && !b.fila.total && parteDeFila(b.fila) === id).map((b) => b.fila.n ?? null));
    const n = bases.size === 1 ? [...bases][0] : null;
    return { clave: id, rotulo, n, pocos: n !== null && n < POCOS_CASOS };
  });
}
