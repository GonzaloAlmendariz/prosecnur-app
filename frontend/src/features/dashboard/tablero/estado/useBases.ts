/**
 * Las bases del estudio en la app (contrato E3, sección 15): cuáles hay, cuál usa el tablero, el rótulo
 * visible de cada una y las capas y la fuente de la base que toca en cada pantalla.
 *
 * En un estudio de una sola base `varias` es falso y ninguna pantalla habla de bases: todo se lee de la
 * única que hay. Con varias, la base de trabajo es la de la página (Diseño) o la elegida en Datos.
 */

import { useEffect, useMemo, useRef } from "react";

import {
  baseDelFiltro,
  baseDePagina,
  BASE_SIN_ESTUDIO,
  basePredeterminada,
  capasDe,
  fuenteDeBase,
  rotuloDeBase,
  rotulosDelMotor,
  tieneVariasBases,
  type CapasDeBase,
} from "../modelo/bases";
import type { BasesDeLaVista, ListasDePreguntas } from "../modelo/contratoVista";
import { elDeAntes } from "../modelo/estables";
import { listasDePreguntas } from "../modelo/paletas";
import { rotuloCorto } from "../modelo/rotulos";
import type { FuenteDelTablero, Pagina, Tablero } from "../modelo/tipos";
import { baseActivaDe, useTableroStore } from "./useTableroStore";

export type BaseListada = {
  base_datos: string;
  /** El rótulo que se muestra: el del tablero o, sin él, el del motor. */
  rotulo: string;
  /** `instancia`: una base de registros repetidos (cuenta registros, no personas). */
  grano: "persona" | "instancia" | null;
  /** El estudio ya no tiene esta base: el documento todavía la nombra. */
  faltante: boolean;
};

export type BasesDelEstudio = {
  /** La base con que calcula el tablero: la que fija o, sin fijar, la activa de Analítica. */
  predeterminada: string;
  /** Más de una base en el estudio: solo entonces la pantalla habla de bases. */
  varias: boolean;
  /** Varias bases y el tablero no fijó la suya: no se puede publicar. */
  sinFijar: boolean;
  lista: BaseListada[];
  rotulo: (base: string) => string;
  /** Rótulo del motor para cada base, sin el del tablero. */
  delMotor: Record<string, string>;
};

/** Rótulo de la base sin estudio: la clave interna ("default") nunca llega a la pantalla. */
export const ROTULO_BASE_DEL_ESTUDIO = "Base del estudio";

/**
 * El rótulo que se muestra. Un estudio sin bases declaradas tiene una sola, con la clave interna `default`: si nadie
 * le puso nombre (el motor devuelve la clave tal cual), se llama "Base del estudio".
 */
export function rotuloVisibleDeBase(rotulo: string, base: string): string {
  const interno = (x: string) => x.trim().toLowerCase() === BASE_SIN_ESTUDIO;
  if (interno(rotulo) || (interno(base) && rotulo === "Base")) return ROTULO_BASE_DEL_ESTUDIO;
  return rotulo;
}

/** Puro: lo prueba `useBases.test.ts`. */
export function basesDelEstudio(
  documento: Tablero | null,
  fuente: FuenteDelTablero | null,
  estado: { baseActiva: string | null; baseSinFijar: boolean; basesFaltantes: readonly string[] },
): BasesDelEstudio {
  const delMotor = rotulosDelMotor(fuente);
  const activa = baseActivaDe({ baseActiva: estado.baseActiva, fuente });
  const predeterminada = documento ? basePredeterminada(documento, activa) : (activa ?? "");
  const varias = tieneVariasBases(fuente);
  const rotulo = (base: string) => rotuloVisibleDeBase(rotuloDeBase(documento, base, delMotor), base);
  const delEstudio = (fuente?.bases_estudio ?? []).map((b): BaseListada => ({ base_datos: b.base_datos, rotulo: rotulo(b.base_datos), grano: b.grano, faltante: false }));
  const faltantes = estado.basesFaltantes
    .filter((b) => !delEstudio.some((x) => x.base_datos === b))
    .map((b): BaseListada => ({ base_datos: b, rotulo: rotulo(b), grano: null, faltante: true }));
  return {
    predeterminada,
    varias,
    // Fijarla en pantalla la quita del aviso antes de que R confirme el guardado.
    sinFijar: varias && documento !== null && documento.bases.predeterminada === null && (estado.baseSinFijar || fuente?.base_sin_fijar === true),
    lista: [...delEstudio, ...faltantes],
    rotulo,
    delMotor,
  };
}

export function useBasesDelEstudio(): BasesDelEstudio {
  const documento = useTableroStore((s) => s.documento);
  const fuente = useTableroStore((s) => s.fuente);
  const baseActiva = useTableroStore((s) => s.baseActiva);
  const baseSinFijar = useTableroStore((s) => s.baseSinFijar);
  const basesFaltantes = useTableroStore((s) => s.basesFaltantes);
  return useMemo(
    () => basesDelEstudio(documento, fuente, { baseActiva, baseSinFijar, basesFaltantes }),
    [documento, fuente, baseActiva, baseSinFijar, basesFaltantes],
  );
}

/** La base de una página (o la predeterminada, sin página). */
export function useBaseDe(pagina?: Pick<Pagina, "base_datos"> | null): string {
  const documento = useTableroStore((s) => s.documento);
  const { predeterminada } = useBasesDelEstudio();
  return documento ? baseDePagina(documento, pagina, predeterminada) : predeterminada;
}

/** Las capas del documento (rótulos, excluidas, colores, agrupaciones, escalas, territorio) para una base. */
export function useCapas(tablero: Tablero, base: string): CapasDeBase {
  return useMemo(() => capasDe(tablero, base), [tablero, base]);
}

/**
 * La fuente de una base con la forma de siempre. Si la fuente leída no la trae, la pide. `null` mientras
 * llega (o si la base no se pudo leer).
 */
export function useFuenteDeBase(base: string): FuenteDelTablero | null {
  const fuente = useTableroStore((s) => s.fuente);
  const propia = useMemo(() => fuenteDeBase(fuente, base), [fuente, base]);
  useEffect(() => {
    if (fuente && !propia && base) void useTableroStore.getState().asegurarBases([base]);
  }, [fuente, propia, base]);
  return propia;
}

/**
 * Lo que la vista (lienzo, Vista previa, láminas) necesita de las bases: la activa, si hay varias, sus rótulos
 * y la lista de opciones de cada pregunta por base.
 */
/** Hasta dónde se comparan dos juegos de bases: base, pregunta, su lista y cada opción. */
const PROFUNDIDAD_DE_LAS_LISTAS = 7;

export function useBasesDeLaVista(tablero: Tablero | null): BasesDeLaVista {
  const fuente = useTableroStore((s) => s.fuente);
  const bases = useBasesDelEstudio();
  const escalas = tablero?.escalas;
  const previas = useRef<BasesDeLaVista[]>([]);
  const armadas = useMemo(() => {
    const listas: Record<string, ListasDePreguntas> = {};
    if (fuente && escalas) {
      const nombres = new Set([bases.predeterminada, ...Object.keys(fuente.por_base)]);
      for (const base of nombres) {
        const f = fuenteDeBase(fuente, base);
        if (f) listas[base] = listasDePreguntas(f, escalas[base] ?? { confirmadas: [], descartadas: [] });
      }
    }
    // Un filtro sin rótulo propio se nombra con el corto de su enunciado, como en la barra del lector.
    const filtros: Record<string, string> = {};
    for (const v of tablero?.cortes.variables ?? []) {
      const enunciado = fuenteDeBase(fuente, baseDelFiltro(tablero as Tablero, v, bases.predeterminada))?.variables.find((x) => x.variable === v)?.etiqueta;
      if (enunciado) filtros[v] = rotuloCorto(enunciado);
    }
    return { activa: bases.predeterminada, varias: bases.varias, rotulos: bases.delMotor, listas, filtros };
  }, [fuente, escalas, tablero, bases.predeterminada, bases.varias, bases.delMotor]);
  // Se arma con cada cambio del documento y casi nunca cambia: con el objeto de antes, los bloques no se repintan.
  return elDeAntes(previas.current, armadas, PROFUNDIDAD_DE_LAS_LISTAS, 2);
}
