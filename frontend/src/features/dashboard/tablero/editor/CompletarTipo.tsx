/**
 * Completar un tipo que pide más preguntas, en el mismo gesto (prototipo,
 * `22-v18-maq-hab-completar-radar` y `-completar-calor`): la lista de
 * preguntas de la misma escala que el estudio tiene, con un interruptor cada
 * una, y "Aplicar". Las primeras que hacen falta vienen encendidas. No deja
 * pasar del tope de preguntas del motor.
 */

import { useId, useState } from "react";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { CATALOGO } from "../modelo/catalogo";
import type { TipoBloque, VariableDeFuente } from "../modelo/tipos";

export type CompletarTipoProps = {
  tipo: TipoBloque;
  /** Preguntas que faltan como mínimo. */
  faltan: number;
  /** Preguntas que ya lleva el bloque. */
  yaTiene: number;
  tope: number;
  candidatas: readonly VariableDeFuente[];
  rotulo: (v: VariableDeFuente) => string;
  alAplicar: (variables: string[]) => void;
  alCancelar: () => void;
};

export function CompletarTipo({ tipo, faltan, yaTiene, tope, candidatas, rotulo, alAplicar, alCancelar }: CompletarTipoProps) {
  const [elegidas, setElegidas] = useState<string[]>(() => candidatas.slice(0, faltan).map((v) => v.variable));
  const lleno = yaTiene + elegidas.length >= tope;
  const porElegir = Math.max(0, faltan - elegidas.length);
  const alcanza = porElegir === 0;
  const idCuenta = useId();
  return (
    <div className="tablero-completar" role="group" aria-label={`Completar ${CATALOGO[tipo].nombre}`}>
      <p className="tablero-completar-tit">
        <b>{CATALOGO[tipo].nombre}</b>
        <small>{`Preguntas que se comparan: faltan al menos ${faltan}`}</small>
      </p>
      {candidatas.length ? (
        <ul className="tablero-completar-lista">
          {candidatas.map((v) => {
            const on = elegidas.includes(v.variable);
            return (
              <li key={v.variable}>
                <PulsoSwitch
                  size="sm"
                  label={rotulo(v)}
                  checked={on}
                  disabled={!on && lleno}
                  describedBy={!on && lleno ? idCuenta : undefined}
                  onCheckedChange={(si) => setElegidas((x) => (si ? [...x, v.variable] : x.filter((y) => y !== v.variable)))}
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="tablero-completar-nota">El estudio no tiene otras preguntas de esta escala.</p>
      )}
      <div className="tablero-completar-acciones">
        <small id={idCuenta}>{lleno ? `Un bloque admite hasta ${tope} preguntas.` : `${elegidas.length} ${elegidas.length === 1 ? "elegida" : "elegidas"}`}</small>
        <PulsoButton variant="ghost" size="sm" onClick={alCancelar}>
          Cancelar
        </PulsoButton>
        <PulsoButton
          variant="primary"
          size="sm"
          aria-disabled={alcanza ? undefined : true}
          ayuda={alcanza ? undefined : `Falta elegir ${porElegir} ${porElegir === 1 ? "pregunta" : "preguntas"}.`}
          onClick={() => alcanza && alAplicar(elegidas)}
        >
          Aplicar
        </PulsoButton>
      </div>
    </div>
  );
}
