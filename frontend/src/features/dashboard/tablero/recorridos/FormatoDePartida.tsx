/**
 * Forma, estilo y paleta con los que nace un recorrido nuevo, en el creador (`CreadorDeRecorrido`). La forma va siempre a la
 * vista, cada una con la portada dibujada en ella; el estilo y la paleta van en "Más opciones" (`AparienciaDePartida`).
 * Todo se cambia después en el formato del recorrido. Grupos de radios nativos: Tab entra al elegido y las flechas
 * cambian.
 */

import { useId } from "react";

import { FORMAS_RECORRIDO, NOMBRES_DE_FORMA, USO_DE_FORMA } from "../modelo/formasDeRecorrido";
import { NOMBRES_DE_ESTILO } from "../modelo/maquetas";
import { ESTILOS_RECORRIDO, type Recorrido } from "../modelo/tipos";
import { fichaDeEstilo } from "./fichasDeFormato";
import { LaminaConCifras } from "./LaminaConCifras";
import type { FormatoNuevo } from "./CreadorDeRecorrido";

type Apariencia = Omit<FormatoNuevo, "nombre">;
import { SelectorDePaleta } from "./SelectorDePaleta";

export type FormatoDePartidaProps = {
  /** El recorrido que se va a crear, en el formato elegido: su primera escena se dibuja en cada ficha. */
  muestra: Recorrido;
  formato: Apariencia;
  alCambiar: (f: Apariencia) => void;
};

/** La forma del recorrido: una ficha por forma con la portada dibujada en ella. */
export function FormaDePartida({ muestra, formato, alCambiar }: FormatoDePartidaProps) {
  const nombre = useId();
  const primera = muestra.pasos[0];
  return (
    <fieldset className="tablero-rec-partida">
      <legend className="tablero-rec-oculto">Forma</legend>
      <div className="tablero-rec-partida-formas" data-qa-geometry-group="tablero/recorridos-listos/forma" data-qa-geometry-contract="equal">
        {FORMAS_RECORRIDO.map((f) => {
          const elegida = f === formato.forma;
          return (
            <label key={f} className={`tablero-rec-partida-ficha is-forma${elegida ? " is-elegido" : ""}`} title={USO_DE_FORMA[f]} data-qa-geometry-member>
              <input type="radio" className="tablero-rec-formato-radio" name={nombre} value={f} checked={elegida} onChange={() => alCambiar({ ...formato, forma: f })} />
              {primera ? (
                <span className="tablero-rec-partida-mini" aria-hidden="true">
                  <LaminaConCifras recorrido={{ ...muestra, forma: f }} paso={primera} indice={0} modo="mini" />
                </span>
              ) : null}
              <span>{NOMBRES_DE_FORMA[f]}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** El estilo de las escenas y la paleta. */
export function AparienciaDePartida({ muestra, formato, alCambiar }: FormatoDePartidaProps) {
  const nombre = useId();
  const primera = muestra.pasos[0];
  return (
    <div className="tablero-rec-partidas">
      <fieldset className="tablero-rec-partida">
        <legend className="tablero-rec-partida-rot">Estilo de las escenas</legend>
        <div className="tablero-rec-partida-formas" data-qa-geometry-group="tablero/recorridos-listos/estilo" data-qa-geometry-contract="equal">
          {ESTILOS_RECORRIDO.map((e) => {
            const elegido = e === formato.estilo;
            return (
              <label key={e} className={`tablero-rec-partida-ficha is-forma${elegido ? " is-elegido" : ""}`} title={fichaDeEstilo(e).uso || undefined} data-qa-geometry-member>
                <input type="radio" className="tablero-rec-formato-radio" name={nombre} value={e} checked={elegido} onChange={() => alCambiar({ ...formato, estilo: e })} />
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
