/**
 * Completar un tipo que pide más preguntas, dentro del panel "Tipo de gráfico" (prototipo aprobado,
 * `22-v18-maq-hab-completar-radar` y `-completar-calor`). Un radar compara al menos tres preguntas de la misma
 * escala, un mapa de calor dos y una dispersión dos: este paso lista las que el estudio tiene, cada una con un
 * interruptor y con la distribución de sus respuestas, y dice cuántas faltan. Las primeras que hacen falta vienen
 * encendidas. No deja pasar del tope de preguntas del tipo (el de la tabla de capacidad, con su frase) ni del tope
 * del motor. "Aplicar" suma las elegidas y cambia el tipo en un solo paso de deshacer; "Tipos de gráfico" vuelve a la
 * galería sin cambiar nada.
 */

import { useId, useState, type ReactNode } from "react";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { Check, ChevronLeft } from "../../../../vendor/lucide-react";
import { CATALOGO } from "../modelo/catalogo";
import type { TipoBloque, VariableDeFuente } from "../modelo/tipos";
import { topeDePreguntas } from "./galeria/limitesDelTipo";

export type CompletarTipoProps = {
  tipo: TipoBloque;
  /** Preguntas que faltan como mínimo. */
  faltan: number;
  /** Preguntas que ya lleva el bloque. */
  yaTiene: number;
  tope: number;
  candidatas: readonly VariableDeFuente[];
  rotulo: (v: VariableDeFuente) => string;
  /** El dibujo de la distribución de una candidata, bajo su nombre. */
  distribucion?: (v: VariableDeFuente) => ReactNode;
  alAplicar: (variables: string[]) => void;
  alCancelar: () => void;
};

/** Lo que dice el pie: cuántas van y, si no alcanzan, cuántas faltan. */
export function cuentaDeElegidas(elegidas: number, faltan: number): string {
  const van = `${elegidas} ${elegidas === 1 ? "elegida" : "elegidas"}`;
  const resto = faltan - elegidas;
  if (resto <= 0) return van;
  return `${van}, ${resto === 1 ? "falta 1" : `faltan ${resto}`}`;
}

export function CompletarTipo({ tipo, faltan, yaTiene, tope, candidatas, rotulo, distribucion, alAplicar, alCancelar }: CompletarTipoProps) {
  const [elegidas, setElegidas] = useState<string[]>(() => candidatas.slice(0, faltan).map((v) => v.variable));
  // El tope del tipo (un radar compara hasta ocho preguntas) manda sobre el del motor cuando es menor.
  const delTipo = topeDePreguntas(tipo);
  const porElTipo = delTipo !== null && delTipo.maximo < tope;
  const lleno = yaTiene + elegidas.length >= (porElTipo ? delTipo.maximo : tope);
  const alcanza = elegidas.length >= faltan;
  const idCuenta = useId();
  const idTitulo = useId();
  const nombre = CATALOGO[tipo].nombre;
  return (
    <div className="tablero-completar" role="group" aria-labelledby={idTitulo}>
      <PulsoButton variant="secondary" size="sm" className="tablero-completar-volver" onClick={alCancelar}>
        <ChevronLeft size={14} aria-hidden="true" />
        Tipos de gráfico
      </PulsoButton>
      <p className="tablero-completar-tit" id={idTitulo}>
        <b>{nombre}</b>
        <span>Preguntas que se comparan</span>
      </p>
      {candidatas.length ? (
        <ul className="tablero-completar-lista" data-qa-geometry-group={`tablero/galeria/completar/${tipo}`} data-qa-geometry-contract="intrinsic">
          {candidatas.map((v) => {
            const on = elegidas.includes(v.variable);
            return (
              <li key={v.variable} className={`tablero-completar-opcion${on ? " is-elegida" : ""}`} data-qa-geometry-member>
                <PulsoSwitch
                  size="sm"
                  label={rotulo(v)}
                  description={distribucion?.(v)}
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
        <small id={idCuenta} role="status">
          {lleno ? (porElTipo ? delTipo.causa : `Un bloque admite hasta ${tope} preguntas.`) : cuentaDeElegidas(elegidas.length, faltan)}
        </small>
        <PulsoButton
          variant="primary"
          size="sm"
          aria-disabled={alcanza ? undefined : true}
          aria-describedby={idCuenta}
          onClick={() => alcanza && alAplicar(elegidas)}
        >
          <Check size={14} aria-hidden="true" />
          Aplicar
        </PulsoButton>
      </div>
    </div>
  );
}
