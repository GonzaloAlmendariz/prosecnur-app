/**
 * Filtros del lector con varias opciones (hilo "Filtrar el Dashboard con varias opciones", 2026-12-18).
 *
 * El filtro del lector sigue siendo una lista de pares `{variable, codigo}` (`FiltroActivo`). Varios pares de una misma
 * variable son varias opciones de un mismo filtro y se suman (O): "Arequipa o Puno". Variables distintas se cruzan (Y):
 * "(Arequipa o Puno) y Mujer". El tope de dos filtros cuenta variables, no pares. Es la misma regla del motor
 * (`.tablero_corte_forma`, dashboard_tablero_resolver.R), que junta los pares por variable.
 *
 * Con protección estricta cada filtro se elige de a una opción: sumar opciones dejaría despejar por resta una cifra que
 * se oculta. En el tablero publicado, cada filtro admite tantas opciones a la vez como estados se calcularon al armarlo
 * (`opcionesALaVez`).
 *
 * Archivo puro: sin React, sin `src/lib`, `src/api` ni `src/components`.
 */

import type { Filtro } from "./tipos";

/** Un filtro con sus opciones elegidas, en el orden en que llegaron. */
export type FiltroAgrupado = { variable: string; codigos: string[] };

/** Junta los pares por variable, en el orden en que aparece cada una, sin repetir opciones. */
export function agruparFiltro(filtro: readonly Filtro[]): FiltroAgrupado[] {
  const out: FiltroAgrupado[] = [];
  for (const f of filtro) {
    const codigos = f.codigos?.length ? f.codigos : [f.codigo];
    let g = out.find((x) => x.variable === f.variable);
    if (!g) {
      g = { variable: f.variable, codigos: [] };
      out.push(g);
    }
    for (const c of codigos) if (!g.codigos.includes(c)) g.codigos.push(c);
  }
  return out;
}

/** Vuelve a pares, uno por opción: la forma en que viaja al motor y se guarda. */
export function desagruparFiltro(grupos: readonly FiltroAgrupado[]): Filtro[] {
  return grupos.flatMap((g) => g.codigos.map((codigo) => ({ variable: g.variable, codigo })));
}

/** Pares de un corte que el motor devuelve con `codigos` (varias opciones) o pares sueltos. */
export function paresDelCorte(corte: readonly Filtro[]): Filtro[] {
  return desagruparFiltro(agruparFiltro(corte));
}

/** Variables del filtro, sin repetir, en su orden. */
export function variablesDelFiltro(filtro: readonly Filtro[]): string[] {
  return agruparFiltro(filtro).map((g) => g.variable);
}

/** Opciones elegidas de una variable (vacío si no se filtra por ella). */
export function codigosElegidos(filtro: readonly Filtro[], variable: string): string[] {
  return agruparFiltro(filtro).find((g) => g.variable === variable)?.codigos ?? [];
}

/** ¿Algún filtro lleva más de una opción? */
export function conVariasOpciones(filtro: readonly Filtro[]): boolean {
  return agruparFiltro(filtro).some((g) => g.codigos.length > 1);
}

/** Primeros `n` filtros (por variable), con todas sus opciones. */
export function primerosFiltros(filtro: readonly Filtro[], n: number): Filtro[] {
  return desagruparFiltro(agruparFiltro(filtro).slice(0, n));
}

/** Mismo filtro: las mismas variables con las mismas opciones, en cualquier orden. */
export function mismoFiltro(a: readonly Filtro[], b: readonly Filtro[]): boolean {
  const ga = agruparFiltro(a);
  const gb = agruparFiltro(b);
  if (ga.length !== gb.length) return false;
  return ga.every((g) => {
    const otro = gb.find((x) => x.variable === g.variable);
    return !!otro && otro.codigos.length === g.codigos.length && g.codigos.every((c) => otro.codigos.includes(c));
  });
}

/** Filtros que estaban en `antes` y no quedan en `despues`, sin contar el de la variable que se acaba de tocar. */
export function filtrosReemplazados(antes: readonly Filtro[], despues: readonly Filtro[], tocada?: string): FiltroAgrupado[] {
  const quedan = new Set(variablesDelFiltro(despues));
  return agruparFiltro(antes).filter((g) => g.variable !== tocada && !quedan.has(g.variable));
}

export type ReglaDeOpciones = {
  /** `cortes.cruzar_dos`: hasta dos filtros a la vez; si no, elegir en otro reemplaza al anterior. */
  cruzarDos: boolean;
  /** Cuántas opciones a la vez admite este filtro (1 = una sola, como un grupo de radios). */
  tope: number;
};

/**
 * Filtro después de un clic en la opción `codigo` de `variable` (`null` es "Todos": quita ese filtro).
 *
 * Con un tope de una opción, elegir otra la reemplaza y volver a elegir la misma la suelta. Con más, el clic suma o
 * quita la opción; sobre el tope no suma (la barra la muestra apagada con su causa). Quitar la última opción quita el
 * filtro. Un filtro nuevo sobre el tope de variables reemplaza al más antiguo, y uno nuevo junto a un filtro con varias
 * opciones lo reemplaza (un filtro con varias opciones se usa solo).
 */
export function alternarOpcion(activo: readonly Filtro[], variable: string, codigo: string | null, regla: ReglaDeOpciones): Filtro[] {
  const grupos = agruparFiltro(activo).map((g) => ({ variable: g.variable, codigos: [...g.codigos] }));
  const i = grupos.findIndex((g) => g.variable === variable);
  if (codigo === null) {
    if (i >= 0) grupos.splice(i, 1);
    return desagruparFiltro(grupos);
  }
  if (i < 0) {
    // Un filtro con varias opciones se usa solo: elegir otro filtro lo reemplaza.
    if (grupos.some((g) => g.codigos.length > 1)) return [{ variable, codigo }];
    grupos.push({ variable, codigos: [codigo] });
    return desagruparFiltro(grupos.slice(-(regla.cruzarDos ? 2 : 1)));
  }
  const g = grupos[i];
  if (g.codigos.includes(codigo)) {
    g.codigos = g.codigos.filter((c) => c !== codigo);
    if (!g.codigos.length) grupos.splice(i, 1);
  } else if (regla.tope <= 1) {
    g.codigos = [codigo];
  } else if (g.codigos.length < regla.tope) {
    g.codigos.push(codigo);
  }
  return desagruparFiltro(grupos);
}

/** "Arequipa", "Arequipa y Puno", "Arequipa, Puno y Cusco"; con más de `max`, "Arequipa, Puno y 3 más". */
export function textoDeOpciones(etiquetas: readonly string[], max = 3): string {
  if (etiquetas.length <= 1) return etiquetas[0] ?? "";
  if (etiquetas.length <= max) return `${etiquetas.slice(0, -1).join(", ")} y ${etiquetas[etiquetas.length - 1]}`;
  const resto = etiquetas.length - (max - 1);
  return `${etiquetas.slice(0, max - 1).join(", ")} y ${resto} más`;
}

/**
 * El filtro que se puede aplicar de uno pedido (por la dirección o un estado guardado): solo las preguntas
 * `declaradas`, hasta dos si se combinan (si no, una) y, en cada una, de a una opción salvo que vaya sola, sin
 * protección estricta y dentro de su tope de opciones a la vez (`modelo/opcionesALaVez.ts`). Lo que sobra se descarta:
 * en el publicado no tendría estado calculado.
 */
export function filtroPermitido(
  pedido: readonly Filtro[],
  declaradas: readonly string[],
  regla: { cruzarDos: boolean; estricta: boolean; topes: Readonly<Record<string, number>> },
): Filtro[] {
  const grupos = agruparFiltro(pedido.filter((f) => declaradas.includes(f.variable))).slice(0, regla.cruzarDos ? 2 : 1);
  const sola = grupos.length === 1 && !regla.estricta;
  return desagruparFiltro(grupos.map((g) => ({ variable: g.variable, codigos: g.codigos.slice(0, sola ? Math.max(1, regla.topes[g.variable] ?? 1) : 1) })));
}
