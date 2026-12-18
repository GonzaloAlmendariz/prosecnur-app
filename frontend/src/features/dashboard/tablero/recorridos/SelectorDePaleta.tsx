/**
 * Paleta de colores del recorrido, en el formato del recorrido (`PanelDelFormato`) y al crear uno (`FormatoDePartida`):
 * cada paleta con sus muestras (tinta, principal, secundario y el principal sobre fondo oscuro, `MUESTRA_DE_PALETA`) y
 * su nombre. Grupo de radios nativo; pasar el puntero o el foco por una paleta la muestra en el escenario sin guardarla
 * (`previaDelFormato.tsx`), igual que los estilos.
 */

import { useId, type FocusEvent } from "react";

import { Check } from "../../../../vendor/lucide-react";
import { MUESTRA_DE_PALETA, NOMBRES_DE_PALETA } from "../modelo/paletasDeRecorrido";
import { PALETAS_RECORRIDO, type PaletaRecorrido } from "../modelo/tipos";
import { salioDeVerdad, usePreviaDelFormato } from "./previaDelFormato";

export type SelectorDePaletaProps = {
  paleta: PaletaRecorrido;
  alCambiar: (p: PaletaRecorrido) => void;
  /** Sin vista previa en el escenario (al crear un recorrido no hay escenario). */
  sinPrevia?: boolean;
  /** Fila compacta: solo las muestras, con el nombre como nombre accesible y ayuda. */
  compacta?: boolean;
};

export function SelectorDePaleta({ paleta, alCambiar, sinPrevia, compacta }: SelectorDePaletaProps) {
  const nombre = useId();
  const { poner: ponerPrevia } = usePreviaDelFormato();
  const poner = sinPrevia ? () => {} : ponerPrevia;
  const salir = (e: FocusEvent<HTMLFieldSetElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) poner(null);
  };
  return (
    <fieldset className={`tablero-rec-paletas${compacta ? " is-compacta" : ""}`} onPointerLeave={(e) => salioDeVerdad(e) && poner(null)} onBlur={salir}>
      <legend className="tablero-rec-oculto">Paleta de colores</legend>
      <div className="tablero-rec-paletas-rejilla" data-qa-geometry-group="tablero/recorridos/paletas" data-qa-geometry-contract="equal">
        {PALETAS_RECORRIDO.map((p) => {
          const elegida = p === paleta;
          return (
            <label
              key={p}
              className={`tablero-rec-paleta${elegida ? " is-elegido" : ""}`}
              title={compacta ? NOMBRES_DE_PALETA[p] : undefined}
              data-qa-geometry-member
              onPointerEnter={() => poner({ paleta: p })}
            >
              <input
                type="radio"
                className="tablero-rec-formato-radio"
                name={nombre}
                value={p}
                checked={elegida}
                onChange={() => alCambiar(p)}
                onFocus={() => poner({ paleta: p })}
                aria-label={compacta ? NOMBRES_DE_PALETA[p] : undefined}
              />
              <span className="tablero-rec-paleta-muestras" aria-hidden="true">
                {MUESTRA_DE_PALETA[p].map((color, i) => (
                  <span key={i} style={{ background: color }} />
                ))}
              </span>
              {compacta ? null : (
                <span className="tablero-rec-paleta-nombre">
                  <span>{NOMBRES_DE_PALETA[p]}</span>
                  {elegida ? <Check size={14} aria-hidden="true" /> : null}
                </span>
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
