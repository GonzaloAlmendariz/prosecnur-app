/**
 * Forma, estilo y paleta con los que nace un recorrido nuevo, sobre la galería de los recorridos listos (`RecorridosListos`): una fila
 * de fichas, cada una con la portada dibujada en ese estilo y su nombre. Las tarjetas de los listos se dibujan en el
 * estilo elegido, y se puede cambiar después en el formato del recorrido. Grupo de radios nativo: Tab entra al
 * elegido y las flechas cambian.
 */

import { useId } from "react";

import { FORMAS_RECORRIDO, NOMBRES_DE_FORMA, USO_DE_FORMA } from "../modelo/formasDeRecorrido";
import { NOMBRES_DE_ESTILO } from "../modelo/maquetas";
import { ESTILOS_RECORRIDO, type Recorrido } from "../modelo/tipos";
import { fichaDeEstilo } from "./fichasDeFormato";
import { LaminaConCifras } from "./LaminaConCifras";
import type { FormatoNuevo } from "./RecorridosListos";
import { SelectorDePaleta } from "./SelectorDePaleta";

export type FormatoDePartidaProps = {
  /** Un recorrido de muestra cuya primera escena se dibuja en cada estilo. */
  muestra: Recorrido;
  formato: FormatoNuevo;
  alCambiar: (f: FormatoNuevo) => void;
};

export function FormatoDePartida({ muestra, formato, alCambiar }: FormatoDePartidaProps) {
  const nombre = useId();
  const nombreForma = useId();
  const primera = muestra.pasos[0];
  const estilo = formato.estilo;
  return (
    <div className="tablero-rec-partidas">
      <fieldset className="tablero-rec-partida">
        <legend className="tablero-rec-partida-rot">Forma</legend>
        <div className="tablero-rec-partida-fila" data-qa-geometry-group="tablero/recorridos-listos/forma" data-qa-geometry-contract="intrinsic">
          {FORMAS_RECORRIDO.map((f) => {
            const elegida = f === formato.forma;
            return (
              <label key={f} className={`tablero-rec-partida-ficha${elegida ? " is-elegido" : ""}`} title={USO_DE_FORMA[f]}>
                <input
                  type="radio"
                  className="tablero-rec-formato-radio"
                  name={nombreForma}
                  value={f}
                  checked={elegida}
                  onChange={() => alCambiar({ ...formato, forma: f })}
                />
                {primera ? (
                  <span className="tablero-rec-partida-mini" aria-hidden="true">
                    <LaminaConCifras recorrido={{ ...muestra, forma: f }} paso={primera} indice={0} modo="mini" estilo={formato.estilo} />
                  </span>
                ) : null}
                <span>{NOMBRES_DE_FORMA[f]}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <fieldset className="tablero-rec-partida">
        <legend className="tablero-rec-partida-rot">Estilo de las escenas</legend>
        <div className="tablero-rec-partida-fila" data-qa-geometry-group="tablero/recorridos-listos/estilo" data-qa-geometry-contract="intrinsic">
          {ESTILOS_RECORRIDO.map((e) => {
            const elegido = e === estilo;
            return (
              <label key={e} className={`tablero-rec-partida-ficha${elegido ? " is-elegido" : ""}`} title={fichaDeEstilo(e).uso || undefined}>
                <input
                  type="radio"
                  className="tablero-rec-formato-radio"
                  name={nombre}
                  value={e}
                  checked={elegido}
                  onChange={() => alCambiar({ ...formato, estilo: e })}
                />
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
      <div className="tablero-rec-partida">
        <span className="tablero-rec-partida-rot" aria-hidden="true">
          Paleta
        </span>
        <SelectorDePaleta paleta={formato.paleta} alCambiar={(paleta) => alCambiar({ ...formato, paleta })} sinPrevia compacta />
      </div>
    </div>
  );
}
