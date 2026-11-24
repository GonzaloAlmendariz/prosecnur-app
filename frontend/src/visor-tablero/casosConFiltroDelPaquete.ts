/**
 * Casos con el filtro del lector en la cabecera del visor (QA desde el disco, 2026-11-24, defecto 1).
 *
 * La cifra no depende de qué bloques tenga la página abierta. El paquete publica los casos de cada filtro en el
 * resultado de un bloque de conteo (`datos/<pagina>/<estado>.json`); si la página abierta no tiene uno, se lee el
 * mismo estado de otra página de la misma base que sí lo tiene y que el índice lista. Es leer una celda que el motor
 * ya publicó con ese mismo corte (`casosDelFiltro`), no calcular. Otra base nunca presta su número.
 *
 * Si ninguna página del paquete trae ese conteo, la cabecera dice el filtro sin cifra de casos y no afirma "en el
 * estudio": el total del estudio ya no es lo que el lector mira.
 *
 * Sin `src/api`, `src/lib` ni `src/components`.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { baseDePagina } from "../features/dashboard/tablero/modelo/bases";
import type { FiltroActivo, OrigenDeResultados } from "../features/dashboard/tablero/modelo/contratoVista";
import type { IndiceDelPaquete, Pagina, Tablero } from "../features/dashboard/tablero/modelo/tipos";
import { casosDelFiltro, textoDeCasosDelLector } from "../features/dashboard/tablero/lector/publicado/casosDelLector";
import { rutaDeEstado } from "./origenPaquete";

/** Una página reducida a su bloque de conteo, para leer solo ese resultado. */
type FuenteDelConteo = Pagina;

/**
 * Páginas que pueden decir los casos del filtro en la base `base`, la abierta primero: sin filtro fijo, de esa base,
 * con un bloque de conteo que responde a los filtros sin filtro ni base propios. De las demás páginas solo las que
 * el índice lista con ese estado (sin índice, solo la abierta: pedir un archivo que no está deja un error).
 */
export function fuentesDelConteo(
  tablero: Tablero,
  indice: IndiceDelPaquete | null,
  abierta: Pagina,
  base: string,
  activa: string | null,
  filtro: FiltroActivo,
): FuenteDelConteo[] {
  if (!filtro.length) return [];
  const listadas = new Set((indice?.archivos ?? []).map((a) => a.ruta));
  const otras = tablero.paginas.filter((p) => p.id !== abierta.id);
  const fuentes: FuenteDelConteo[] = [];
  for (const p of [abierta, ...otras]) {
    if (p.filtro || baseDePagina(tablero, p, activa) !== base) continue;
    if (p !== abierta && !listadas.has(rutaDeEstado(p.id, filtro, tablero.cortes.variables))) continue;
    const conteo = p.bloques.find((b) => b.consulta?.medida === "conteo" && b.consulta.cortes && !b.consulta.filtro && !b.consulta.base_datos);
    if (conteo) fuentes.push({ ...p, bloques: [conteo] });
  }
  return fuentes;
}

/** Lo leído: mientras se busca, `cargando`; después, los casos o `null` si ninguna página del paquete los trae. */
export type CasosConFiltro = { estado: "sin_filtro" } | { estado: "cargando" } | { estado: "listo"; casos: number | null };

/** Lee, en orden, el conteo del filtro en cada fuente hasta dar con uno publicado. */
export async function leerCasosConFiltro(origen: Pick<OrigenDeResultados, "resultadosDePagina">, fuentes: readonly FuenteDelConteo[], filtro: FiltroActivo, senal?: AbortSignal): Promise<number | null> {
  for (const f of fuentes) {
    if (senal?.aborted) return null;
    let resultado;
    try {
      resultado = (await origen.resultadosDePagina(f, filtro, senal))[f.bloques[0].id] ?? null;
    } catch {
      // Un estado ilegible en una página no tumba la cabecera: se prueba la siguiente.
      continue;
    }
    const casos = resultado ? casosDelFiltro(f, { [f.bloques[0].id]: { estado: "listo", resultado } }, filtro) : null;
    if (casos !== null) return casos;
  }
  return null;
}

export function useCasosConFiltro(origen: Pick<OrigenDeResultados, "resultadosDePagina">, fuentes: readonly FuenteDelConteo[], filtro: FiltroActivo): CasosConFiltro {
  const clave = useMemo(() => `${fuentes.map((f) => `${f.id}/${f.bloques[0].id}`).join("|")}#${filtro.map((f) => `${f.variable}=${f.codigo}`).join("+")}`, [fuentes, filtro]);
  const [leido, setLeido] = useState<{ clave: string; casos: number | null } | null>(null);
  // `clave` resume las fuentes y el filtro: con los mismos no se vuelve a leer aunque lleguen como objetos nuevos.
  const vigentes = useRef({ fuentes, filtro });
  vigentes.current = { fuentes, filtro };
  useEffect(() => {
    const { fuentes: f, filtro: activo } = vigentes.current;
    if (!activo.length) return undefined;
    const control = new AbortController();
    leerCasosConFiltro(origen, f, activo, control.signal).then((casos) => {
      if (!control.signal.aborted) setLeido({ clave, casos });
    });
    return () => control.abort();
  }, [origen, clave]);
  if (!filtro.length) return { estado: "sin_filtro" };
  return leido?.clave === clave ? { estado: "listo", casos: leido.casos } : { estado: "cargando" };
}

/**
 * Texto de la cabecera: "1,283 casos en el estudio", con el filtro ", 222 casos con el filtro" y, si el paquete no
 * trae los casos de ese filtro, el filtro en palabras sin cifra ("Filtro: Distrito, Ate (Vitarte)").
 */
export function textoDeCasosDelVisor(estudio: number, filtro: CasosConFiltro, base: string | null, filtroEnPalabras: readonly string[]): string {
  if (filtro.estado === "sin_filtro" || filtro.estado === "cargando") return textoDeCasosDelLector(estudio, null, base);
  if (filtro.casos !== null) return textoDeCasosDelLector(estudio, filtro.casos, base);
  return `${filtroEnPalabras.length > 1 ? "Filtros" : "Filtro"}: ${filtroEnPalabras.join("; ")}`;
}
