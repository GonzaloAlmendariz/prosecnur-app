// Cifras de la cabecera "Diseño vigente": cuándo un indicador no tiene cifra.
//
// Un indicador vacío ocupa su celda en la misma rejilla que los demás y dice
// "Por calcular". Antes salía a una banda a lo ancho bajo la rejilla (L18) y la
// cabecera cambiaba de geometría según cuántos tuvieran cifra (2026-11-14).

export type IndicadorConValor = { label: string; value: number | null; texto?: string };

export function esIndicadorVacio(indicador: IndicadorConValor): boolean {
  if (indicador.texto?.trim()) return false;
  return indicador.value == null;
}

/** Una celda de la tira: un indicador, o los indicadores de un grupo que están todos pendientes. */
export type CeldaDeResumen<T extends IndicadorConValor> =
  | { tipo: "indicador"; indicador: T }
  | { tipo: "pendientes"; grupo: string; indicadores: T[] };

/**
 * Los indicadores de un mismo grupo que están todos sin cifra se muestran como UNA celda con su estado dicho una
 * sola vez (19 nov 2026, M2-1): cuatro celdas con la misma frase pendiente empujaban el contenido sin informar.
 * Con una sola cifra en el grupo, la tira queda como siempre. Se agrupa solo si hay dos o más, y la celda agrupada
 * ocupa el lugar del primero del grupo.
 */
export function agruparPendientes<T extends IndicadorConValor & { grupo?: string }>(indicadores: T[]): Array<CeldaDeResumen<T>> {
  const porGrupo = new Map<string, T[]>();
  for (const i of indicadores) {
    if (!i.grupo) continue;
    porGrupo.set(i.grupo, [...(porGrupo.get(i.grupo) ?? []), i]);
  }
  const agrupables = new Set(
    [...porGrupo.entries()]
      .filter(([, miembros]) => miembros.length > 1 && miembros.every(esIndicadorVacio))
      .map(([grupo]) => grupo),
  );
  const yaPuestos = new Set<string>();
  const celdas: Array<CeldaDeResumen<T>> = [];
  for (const i of indicadores) {
    if (i.grupo && agrupables.has(i.grupo)) {
      if (yaPuestos.has(i.grupo)) continue;
      yaPuestos.add(i.grupo);
      celdas.push({ tipo: "pendientes", grupo: i.grupo, indicadores: porGrupo.get(i.grupo) ?? [] });
    } else {
      celdas.push({ tipo: "indicador", indicador: i });
    }
  }
  return celdas;
}
