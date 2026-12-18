/**
 * Galería de formas del recorrido, en el formato del recorrido (`PanelDelFormato`). La forma decide cómo se componen la
 * portada, los separadores y el cierre (`modelo/formasDeRecorrido.ts`); cada ficha dibuja esas escenas del recorrido
 * en la forma, con su nombre y para qué sirve.
 *
 * Grupo de radios nativo, como los estilos: Tab entra a la elegida y las flechas cambian (y guardan) la forma; el puntero
 * o el foco la muestran en el escenario sin guardarla (`previaDelFormato.tsx`).
 */

import { useId, type FocusEvent } from "react";

import { Check } from "../../../../vendor/lucide-react";
import { FORMAS_DE_CLASE, FORMAS_RECORRIDO, NOMBRES_DE_FORMA, USO_DE_FORMA, formaDe, type FormaRecorrido } from "../modelo/formasDeRecorrido";
import type { Paso, Recorrido } from "../modelo/tipos";
import { LaminaConCifras } from "./LaminaConCifras";
import { salioDeVerdad, usePreviaDelFormato } from "./previaDelFormato";

const esApertura = (p: Paso): boolean => p.maqueta in FORMAS_DE_CLASE;

/**
 * Dónde se ve la vista previa de una forma en el escenario: la escena elegida si es una apertura (portada, separador,
 * cierre o texto); si no, la primera apertura del guion; `null` si el recorrido no tiene ninguna o es la elegida.
 */
export function aperturaParaLaForma(pasos: readonly Paso[], elegida: number): number | null {
  if (pasos[elegida] && esApertura(pasos[elegida])) return null;
  const i = pasos.findIndex(esApertura);
  return i < 0 ? null : i;
}

/** Las escenas que cambian con la forma, una de cada clase y en el orden del guion (portada, separador y cierre); si el recorrido no tiene ninguna, la elegida. */
export function escenasDeLaForma(recorrido: Recorrido, elegida: { paso: Paso; indice: number }): { paso: Paso; indice: number }[] {
  const vistas = new Set<string>();
  const out: { paso: Paso; indice: number }[] = [];
  recorrido.pasos.forEach((paso, indice) => {
    if ((paso.maqueta === "portada" || paso.maqueta === "separador" || paso.maqueta === "cierre") && !vistas.has(paso.maqueta)) {
      vistas.add(paso.maqueta);
      out.push({ paso, indice });
    }
  });
  return out.length ? out : [elegida];
}

export type SelectorDeFormaProps = {
  recorrido: Recorrido;
  paso: Paso;
  indice: number;
  alCambiar: (f: FormaRecorrido) => void;
};

export function SelectorDeForma({ recorrido, paso, indice, alCambiar }: SelectorDeFormaProps) {
  const nombre = useId();
  const { poner } = usePreviaDelFormato();
  const actual = formaDe(recorrido);
  const escenas = escenasDeLaForma(recorrido, { paso, indice });
  const salir = (e: FocusEvent<HTMLFieldSetElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) poner(null);
  };
  return (
    <fieldset className="tablero-rec-galeria" onPointerLeave={(e) => salioDeVerdad(e) && poner(null)} onBlur={salir}>
      <legend className="tablero-rec-oculto">Forma del recorrido</legend>
      <div className="tablero-rec-formas" data-qa-geometry-group="tablero/recorridos/formas" data-qa-geometry-contract="equal">
        {FORMAS_RECORRIDO.map((f) => {
          const elegida = f === actual;
          const enLaForma: Recorrido = { ...recorrido, forma: f };
          return (
            <label key={f} className={`tablero-rec-formato tablero-rec-forma${elegida ? " is-elegido" : ""}`} data-qa-geometry-member onPointerEnter={() => poner({ forma: f })}>
              <input
                type="radio"
                className="tablero-rec-formato-radio"
                name={nombre}
                value={f}
                checked={elegida}
                onChange={() => alCambiar(f)}
                onFocus={() => poner({ forma: f })}
                aria-describedby={`${nombre}-${f}`}
              />
              <span className="tablero-rec-forma-minis" data-escenas={escenas.length} aria-hidden="true">
                {escenas.map((x) => (
                  <span key={x.paso.id} className="tablero-rec-formato-mini">
                    <LaminaConCifras recorrido={enLaForma} paso={x.paso} indice={x.indice} modo="mini" />
                  </span>
                ))}
              </span>
              <span className="tablero-rec-formato-nombre">
                <span>{NOMBRES_DE_FORMA[f]}</span>
                {elegida ? <Check size={14} aria-hidden="true" /> : null}
              </span>
              <span className="tablero-rec-formato-uso" id={`${nombre}-${f}`}>
                {USO_DE_FORMA[f]}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
