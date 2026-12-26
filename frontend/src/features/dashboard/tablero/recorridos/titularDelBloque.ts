/**
 * El titular de partida de una escena según sus gráficos: con uno, su título corto; con dos o tres, sus nombres ("Región
 * y sexo") o el de la página si no caben; con más, el de la página (`titularDeVarios`, el mismo de "Grabar escena"). Lo
 * usan la escena nueva y todo cambio de sus gráficos, que lo renueva mientras el analista no lo haya escrito.
 */

import { rotulosDelBloque } from "../modelo/bases";
import { bloquesDistintos } from "../modelo/operacionesDeEscenas";
import type { Escena, Tablero } from "../modelo/tipos";
import { titularDeVarios } from "./grabarPaso";
import { tituloCortoDelBloque } from "./laminasDePartida";

export type TitularDeBloques = (bloques: readonly string[]) => string;

export const titularDeLosBloques =
  (documento: Tablero): TitularDeBloques =>
  (bloques) => {
    const pagina = documento.paginas.find((p) => p.bloques.some((b) => bloques.includes(b.id)));
    if (!pagina) return "";
    const deLaPagina = bloques.flatMap((id) => pagina.bloques.find((b) => b.id === id) ?? []);
    if (deLaPagina.length > 1) return titularDeVarios(documento, pagina, deLaPagina);
    return tituloCortoDelBloque({ pagina, bloque: deLaPagina[0] }, rotulosDelBloque(documento, pagina, deLaPagina[0]));
  };

/**
 * La escena `despues` con el titular que le toca tras cambiar sus gráficos: si el de `antes` era el de partida (vacío, el
 * de todos o el de su primer gráfico, como nacía antes), pasa al de los nuevos, o queda vacío si ya no tiene. Uno escrito
 * por el analista se conserva. Antes el titular se quedaba con el de la página anterior y un cierre heredaba el de un
 * gráfico (investigación con Acredita y DCI, 2026-12-20).
 */
export function conTitularDePartida(antes: Escena, despues: Escena, titularDe: TitularDeBloques): Escena {
  const eran = bloquesDistintos(antes);
  const son = bloquesDistintos(despues);
  // Lo que no cambia los gráficos no toca el título, y un cambio que ya lo escribió manda.
  if (despues.titular !== antes.titular || (eran.length === son.length && eran.every((b) => son.includes(b)))) return despues;
  const dePartida = !antes.titular.trim() || (eran.length > 0 && [titularDe(eran), titularDe(eran.slice(0, 1))].includes(antes.titular));
  const titular = dePartida ? (son.length ? titularDe(son) : "") : despues.titular;
  return titular === despues.titular ? despues : { ...despues, titular };
}
