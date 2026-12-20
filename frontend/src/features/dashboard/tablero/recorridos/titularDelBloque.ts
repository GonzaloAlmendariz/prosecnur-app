/**
 * El titular de partida de una escena: el título corto de su primer bloque, con los rótulos de su base. Lo usan la escena
 * nueva y el cambio de página del encuadre, que lo renueva mientras el analista no lo haya escrito.
 */

import { rotulosDelBloque } from "../modelo/bases";
import { bloquesDistintos } from "../modelo/operacionesDeEscenas";
import type { Escena, Tablero } from "../modelo/tipos";
import { tituloCortoDelBloque } from "./laminasDePartida";

export function titularDelBloque(documento: Tablero, bloque: string): string {
  for (const pagina of documento.paginas) {
    const b = pagina.bloques.find((x) => x.id === bloque);
    if (b) return tituloCortoDelBloque({ pagina, bloque: b }, rotulosDelBloque(documento, pagina, b));
  }
  return "";
}

/**
 * La escena `despues` con el titular que le toca tras cambiar su encuadre: si el de `antes` era el de partida (vacío o el
 * título de su primer bloque), pasa al de su nuevo primer bloque, o queda vacío si ya no tiene bloques. Uno escrito por el
 * analista se conserva. Antes el titular se quedaba con el de la página anterior y un cierre heredaba el de un gráfico
 * (investigación con Acredita y DCI, 2026-12-20).
 */
export function conTitularDePartida(antes: Escena, despues: Escena, titularDe: (bloque: string) => string): Escena {
  const primeroAntes = bloquesDistintos(antes)[0];
  const dePartida = !antes.titular.trim() || (primeroAntes !== undefined && antes.titular === titularDe(primeroAntes));
  if (!dePartida) return despues;
  const primero = bloquesDistintos(despues)[0];
  const titular = primero !== undefined ? titularDe(primero) : "";
  return titular === despues.titular ? despues : { ...despues, titular };
}
