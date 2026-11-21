/**
 * Las pestañas de Diseño son las páginas del documento (ADR 0151 §9): la dirección
 * nombra una página por su id estable (`pestana=p_panorama`), nunca por su nombre.
 * La dirección normaliza `pestana` (`normalizarToken`: minúsculas y guion bajo a guion),
 * así que se compara por esa forma: un documento guardado con `p_panorama` abre igual.
 * Archivo puro: lo prueba `pestanasTablero.test.ts`.
 */

import { normalizarToken } from "../../../../lib/navegacion/direccion";
import type { Pagina, Tablero } from "../modelo/tipos";

export type PaginaResuelta = {
  /** La página que se abre; `null` si el tablero no tiene páginas. */
  pagina: Pagina | null;
  /**
   * La dirección pedía una página que ya no existe y se abrió la primera. La vista lo
   * dice en pantalla en vez de cambiar de página en silencio.
   */
  retirada: boolean;
};

export function resolverPagina(tablero: Pick<Tablero, "paginas">, pedida: string | null | undefined): PaginaResuelta {
  const primera = tablero.paginas[0] ?? null;
  if (!pedida) return { pagina: primera, retirada: false };
  const buscada = normalizarToken(pedida);
  const encontrada = tablero.paginas.find((p) => p.id === pedida || normalizarToken(p.id) === buscada);
  if (encontrada) return { pagina: encontrada, retirada: false };
  return { pagina: primera, retirada: primera !== null };
}
