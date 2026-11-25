/**
 * Miniatura de un tipo en el panel "Tipo de gráfico": el bloque seleccionado dibujado con ese tipo y con sus cifras,
 * a escala. Es la pieza publicada de `bloques/`, tal cual: lo que se ve aquí es lo que quedará en la página.
 *
 * - Con cifras: el bloque real sobre una caja de tamaño fijo, reducida para caber en la tarjeta. Sin título ni pie:
 *   la tarjeta ya dice el tipo y el panel dice la pregunta.
 * - Mientras llegan las cifras: la silueta en gris, quieta.
 * - Un tipo cuya miniatura no pide cifras (los mapas, o uno al que todavía le falta el segmento) lleva su pictograma.
 *
 * Decorativa: el nombre del tipo es el nombre accesible de la tarjeta, y el bloque queda inerte.
 */

import { componenteDe } from "../../bloques/registro";
import type { CargaDeBloque, ContextoDeBloque } from "../../modelo/contratoVista";
import type { Bloque, TipoBloque } from "../../modelo/tipos";
import { MaquetaDeTipo } from "../maquetas/MaquetaDeTipo";

/** Caja en que se dibuja el bloque antes de reducirlo. La hoja usa las mismas medidas (`--tablero-gal-caja-*`). */
export const CAJA_DE_LA_MINIATURA = { ancho: 336, alto: 204 } as const;

export type MiniaturaDeTipoProps = {
  tipo: TipoBloque;
  /** El bloque con ese tipo. */
  bloque: Bloque;
  /** Sus cifras; `null` si este tipo no las pide para su miniatura. */
  carga: CargaDeBloque | null;
  contexto: ContextoDeBloque | null;
  apagada?: boolean;
};

function inerte(el: HTMLDivElement | null) {
  el?.setAttribute("inert", "");
}

export function MiniaturaDeTipo({ tipo, bloque, carga, contexto, apagada = false }: MiniaturaDeTipoProps) {
  const viva = !apagada && carga?.estado === "listo" && carga.resultado !== null && contexto !== null;
  if (viva) {
    const Componente = componenteDe(tipo);
    return (
      <div className="tablero-gal-mini" data-forma="bloque" aria-hidden="true">
        <div ref={inerte} className="tablero-gal-mini-caja tb-pagina">
          <div className="tablero-celda-contenido">
            <Componente bloque={bloque} carga={carga} contexto={contexto} resaltado={null} />
          </div>
        </div>
      </div>
    );
  }
  const espera = !apagada && carga?.estado === "cargando";
  return (
    <div className="tablero-gal-mini" data-forma={espera ? "espera" : "pictograma"} aria-hidden="true">
      <MaquetaDeTipo tipo={tipo} estado={apagada || espera ? "apagada" : "disponible"} />
    </div>
  );
}
