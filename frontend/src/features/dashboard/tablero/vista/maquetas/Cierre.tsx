/**
 * Cierre con ficha técnica: titular a la izquierda y la ficha del estudio en una caja
 * a la derecha (prototipo aprobado, `MAQ.cierre`; `22-v14-rec2-*-cierre`). La ficha
 * es el bloque Ficha técnica con los datos que el motor publica (X13: letra legible).
 */

import { formaDe } from "../../modelo/formasDeRecorrido";
import { CierreConForma } from "./aperturas";
import { Apoyo, Marca, Pie, RanuraDeFicha, titularDibujado, type MaquetaProps } from "./comun";

export function Cierre(p: MaquetaProps) {
  const forma = formaDe(p.recorrido);
  if (forma !== "clasica") return <CierreConForma p={p} forma={forma} />;
  return (
    <>
      <div className="tb-lam-cierre">
        <div className="tb-lam-cierre-txt" data-parte="1">
          <Marca />
          <h2 className="tb-lam-titular is-cierre">{titularDibujado(p.paso, p.tablero)}</h2>
          <Apoyo texto={p.paso.apoyo} parte={1} />
        </div>
        <RanuraDeFicha p={p} clase="is-ficha" />
      </div>
      <Pie p={p} />
    </>
  );
}
