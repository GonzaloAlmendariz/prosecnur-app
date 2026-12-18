/**
 * Galería de estilos del recorrido, en el formato del recorrido (`PanelDelFormato`). Cada estilo con la escena elegida
 * dibujada en él, su nombre y para qué sirve, agrupados en claros y oscuros (`fichasDeFormato.ts`).
 *
 * Es un grupo de radios nativo: Tab entra al elegido y las flechas cambian (y guardan) el estilo. Pasar el puntero o
 * llevar el foco a un estilo lo muestra en el escenario sin guardarlo (`previaDelFormato.tsx`); al salir de la galería
 * vuelve el guardado.
 */

import { useId, type FocusEvent } from "react";

import { Check } from "../../../../vendor/lucide-react";
import { NOMBRES_DE_ESTILO } from "../modelo/maquetas";
import { ESTILOS_RECORRIDO, type EstiloRecorrido, type Paso, type Recorrido } from "../modelo/tipos";
import { estilosPorTono, fichaDeEstilo, NOMBRE_DEL_TONO } from "./fichasDeFormato";
import { LaminaConCifras } from "./LaminaConCifras";
import { salioDeVerdad, usePreviaDelFormato } from "./previaDelFormato";

export type SelectorDeEstiloProps = {
  recorrido: Recorrido;
  /** La escena que se dibuja en cada estilo (la elegida en el armado). */
  paso: Paso;
  indice: number;
  alCambiar: (e: EstiloRecorrido) => void;
};

export function SelectorDeEstilo({ recorrido, paso, indice, alCambiar }: SelectorDeEstiloProps) {
  const nombre = useId();
  const { poner } = usePreviaDelFormato();
  const salir = (e: FocusEvent<HTMLFieldSetElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) poner(null);
  };
  return (
    <fieldset className="tablero-rec-galeria" onPointerLeave={(e) => salioDeVerdad(e) && poner(null)} onBlur={salir}>
      <legend className="tablero-rec-oculto">Estilo de las escenas</legend>
      {estilosPorTono(ESTILOS_RECORRIDO).map((g) => (
        <div key={g.tono} className="tablero-rec-galeria-grupo">
          <p className="tablero-rec-galeria-tono" aria-hidden="true">
            {NOMBRE_DEL_TONO[g.tono]}
          </p>
          <div className="tablero-rec-galeria-rejilla" data-qa-geometry-group={`tablero/recorridos/estilos-${g.tono}`} data-qa-geometry-contract="equal">
            {g.estilos.map((e) => {
              const elegido = e === recorrido.estilo;
              const uso = fichaDeEstilo(e).uso;
              return (
                <label key={e} className={`tablero-rec-formato${elegido ? " is-elegido" : ""}`} data-qa-geometry-member onPointerEnter={() => poner({ estilo: e })}>
                  <input
                    type="radio"
                    className="tablero-rec-formato-radio"
                    name={nombre}
                    value={e}
                    checked={elegido}
                    onChange={() => alCambiar(e)}
                    onFocus={() => poner({ estilo: e })}
                    aria-describedby={uso ? `${nombre}-${e}` : undefined}
                  />
                  <span className="tablero-rec-formato-mini" aria-hidden="true">
                    <LaminaConCifras recorrido={recorrido} paso={paso} indice={indice} modo="mini" estilo={e} />
                  </span>
                  <span className="tablero-rec-formato-nombre">
                    <span>{NOMBRES_DE_ESTILO[e]}</span>
                    {elegido ? <Check size={14} aria-hidden="true" /> : null}
                  </span>
                  {uso ? (
                    <span className="tablero-rec-formato-uso" id={`${nombre}-${e}`}>
                      {uso}
                    </span>
                  ) : null}
                </label>
              );
            })}
          </div>
        </div>
      ))}
    </fieldset>
  );
}
