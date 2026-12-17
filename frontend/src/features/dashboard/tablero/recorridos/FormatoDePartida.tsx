/**
 * Estilo con el que nace un recorrido nuevo, sobre la galería de los recorridos listos (`RecorridosListos`): una fila
 * de fichas, cada una con la portada dibujada en ese estilo y su nombre. Las tarjetas de los listos se dibujan en el
 * estilo elegido, y se puede cambiar después en el formato del recorrido. Grupo de radios nativo: Tab entra al
 * elegido y las flechas cambian.
 */

import { useId } from "react";

import { NOMBRES_DE_ESTILO } from "../modelo/maquetas";
import { ESTILOS_RECORRIDO, type EstiloRecorrido, type Recorrido } from "../modelo/tipos";
import { fichaDeEstilo } from "./fichasDeFormato";
import { LaminaConCifras } from "./LaminaConCifras";

export type FormatoDePartidaProps = {
  /** Un recorrido de muestra cuya primera escena se dibuja en cada estilo. */
  muestra: Recorrido;
  estilo: EstiloRecorrido;
  alCambiar: (e: EstiloRecorrido) => void;
};

export function FormatoDePartida({ muestra, estilo, alCambiar }: FormatoDePartidaProps) {
  const nombre = useId();
  const primera = muestra.pasos[0];
  return (
    <fieldset className="tablero-rec-partida">
      <legend className="tablero-rec-partida-rot">Estilo de las escenas</legend>
      <div className="tablero-rec-partida-fila" data-qa-geometry-group="tablero/recorridos-listos/estilo" data-qa-geometry-contract="intrinsic">
        {ESTILOS_RECORRIDO.map((e) => {
          const elegido = e === estilo;
          return (
            <label key={e} className={`tablero-rec-partida-ficha${elegido ? " is-elegido" : ""}`} title={fichaDeEstilo(e).uso || undefined}>
              <input type="radio" className="tablero-rec-formato-radio" name={nombre} value={e} checked={elegido} onChange={() => alCambiar(e)} />
              {primera ? (
                <span className="tablero-rec-partida-mini" aria-hidden="true">
                  <LaminaConCifras recorrido={muestra} paso={primera} indice={0} modo="mini" estilo={e} />
                </span>
              ) : null}
              <span>{NOMBRES_DE_ESTILO[e]}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
