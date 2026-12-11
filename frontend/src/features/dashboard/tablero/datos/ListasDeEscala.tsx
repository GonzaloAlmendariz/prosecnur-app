/**
 * Datos > Preguntas, escalas: las listas de opciones que Analítica tiene por ordinales. La escala se declara solo en
 * Analítica (decisión de Gonzalo del 2026-12-10); aquí se ve, una vez por lista y no en cada pregunta que la usa.
 * Cada lista muestra sus opciones en orden, con el tono de su posición, y cuántas preguntas la comparten. Las opciones
 * fuera de la escala ("Sin información") van al final, en gris y separadas: no son su punto más alto.
 */

import { formatoConteoDe } from "../../../../lib/formatoNumero";
import type { ListaDeEscala } from "./modeloDatos";

/** "Muy insatisfecho a Muy satisfecho": la lista por sus extremos. */
export function nombreDeLista(l: Pick<ListaDeEscala, "opciones">): string {
  const [primera, ...resto] = l.opciones;
  const ultima = resto[resto.length - 1];
  return ultima ? `${primera} a ${ultima}` : (primera ?? "");
}

export function ListasDeEscala({ listas }: { listas: readonly ListaDeEscala[] }) {
  return (
    <ul className="tablero-datos-escalas" aria-label="Listas de opciones ordenadas" data-qa-geometry-group="tablero/datos/escalas" data-qa-geometry-contract="intrinsic">
      {listas.map((l) => (
        <li key={l.lista} className="tablero-datos-escala-fila" data-confirmada={l.confirmada}>
          <ol className="tablero-datos-escala-opciones" aria-label={`Opciones de la lista ${nombreDeLista(l)}`} style={{ ["--n" as string]: String(l.opciones.length + l.fuera.length) }}>
            {l.opciones.map((o, i) => (
              <li key={`${i}-${o}`} data-paso={Math.round((i / Math.max(1, l.opciones.length - 1)) * 5)} title={o}>
                {o}
              </li>
            ))}
            {l.fuera.map((o, i) => (
              <li key={`fuera-${i}-${o}`} data-fuera="" title={`${o}: fuera de la escala`}>
                {o}
              </li>
            ))}
          </ol>
          <span className="tablero-datos-escala-cuenta">{formatoConteoDe(l.preguntas.length, "pregunta")}</span>
        </li>
      ))}
    </ul>
  );
}
