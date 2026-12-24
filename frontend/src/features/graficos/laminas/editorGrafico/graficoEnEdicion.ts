// Lo que comparten la lámina y la tabla de variables del gráfico que se edita: qué barra está señalada y las cifras que
// la maqueta dibuja. La tabla muestra esas mismas barras; no calcula otras.

import { createContext, useContext, useEffect, useMemo } from "react";
import { create } from "zustand";
import type { CategoriaEscala, DibujoMaqueta, FilaEscala } from "../../../../api/graficosMaqueta";
import type { CifraDeRanura } from "../maqueta/concepto/useCifrasMaqueta";
import { claveDeBarra, claveDePar, claveDePregunta, parteDeFila } from "./clavesDeBarra";

type Estado = {
  /** La barra que se pulsó en la lámina: el editor abre su bloque. */
  pedida: string | null;
  senalada: string | null;
  senalar: (clave: string | null) => void;
  dibujos: Readonly<Record<string, DibujoMaqueta>>;
};

export const useEdicionUi = create<Estado>((set) => ({
  pedida: null,
  senalada: null,
  senalar: (senalada) => set((s) => (s.senalada === senalada ? s : { senalada })),
  dibujos: {},
}));

/** Publica las cifras de cada gráfico de la lámina. Mientras se recalculan quedan las anteriores, como en la maqueta: la
    clave de cada barra sale de su pregunta, así que una celda recién cambiada espera la suya. */
export function usePublicarDibujos(slideId: string, cifras: ReadonlyMap<string, CifraDeRanura>): void {
  useEffect(() => useEdicionUi.setState({ senalada: null, pedida: null }), [slideId]);   // la misma pregunta en otra lámina es otra barra
  useEffect(() => {
    const dibujos: Record<string, DibujoMaqueta> = {};
    for (const [slot, c] of cifras) if (c.dibujo) dibujos[`${slideId}|${slot}`] = c.dibujo;
    const antes = useEdicionUi.getState().dibujos, claves = Object.keys(dibujos);
    if (claves.length === Object.keys(antes).length && claves.every((k) => antes[k] === dibujos[k])) return;
    useEdicionUi.setState({ dibujos });
  });
}

export type GraficoEnEdicion = { slideId: string; slot: string };

/** `null` fuera del editor: las celdas no piden cifras. */
export const ContextoGrafico = createContext<GraficoEnEdicion | null>(null);
export const useGraficoEnEdicion = (): GraficoEnEdicion | null => useContext(ContextoGrafico);

export type BarraDibujada = { fila: FilaEscala; categorias: readonly CategoriaEscala[]; bloque: number };

const SIN_BARRAS: ReadonlyMap<string, BarraDibujada> = new Map();

/** Las barras de escala del gráfico abierto, por su clave, en el orden de la lámina. */
export function useBarrasDibujadas(): ReadonlyMap<string, BarraDibujada> {
  const g = useGraficoEnEdicion();
  const dibujo = useEdicionUi((s) => (g ? s.dibujos[`${g.slideId}|${g.slot}`] : undefined));
  return useMemo(() => (dibujo ? barrasDe(dibujo) : SIN_BARRAS), [dibujo]);
}

export function barrasDe(d: DibujoMaqueta | undefined): ReadonlyMap<string, BarraDibujada> {
  const salida = new Map<string, BarraDibujada>();
  const partes = d?.forma === "partes" ? d.partes.map((p) => p.dibujo) : d ? [d] : [];
  partes.forEach((p, bloque) => {
    if (p.forma === "escala") for (const fila of p.filas) salida.set(claveDeBarra(bloque, fila), { fila, categorias: p.categorias, bloque });
  });
  return salida;
}

export type ColumnaDeGrupo = { id: string; rotulo: string };

/** Los grupos de un bloque dividido por una variable, con su rótulo de la lámina, y la clave de cada pregunta en ellos. */
export function gruposDibujados(barras: ReadonlyMap<string, BarraDibujada>, bloque: number, refs: readonly string[]): { columnas: ColumnaDeGrupo[]; clave: (ref: string, grupo: string) => string } {
  const columnas = new Map<string, string>();
  let conPregunta = false;
  for (const b of barras.values()) {
    if (b.bloque !== bloque) continue;
    if (b.fila.grupoId) conPregunta = true;
    const id = parteDeFila(b.fila);
    if (id && !refs.includes(id) && !columnas.has(id)) columnas.set(id, b.fila.rotulo);
  }
  return {
    columnas: [...columnas].map(([id, rotulo]) => ({ id, rotulo })),
    // Con una sola pregunta el motor no repite de cuál es cada barra: su clave es el grupo.
    clave: (ref, grupo) => (conPregunta ? claveDePar(bloque, ref, grupo) : claveDePregunta(bloque, grupo)),
  };
}
