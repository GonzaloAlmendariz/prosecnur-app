/**
 * Hallazgo: una frase grande con su cifra viva dentro, centrada (prototipo aprobado,
 * `MAQ.cita`; `22-v14-rec2-editorial-cita`). La frase y la cifra son las del bloque
 * Hallazgo; la cifra cambia con el filtro de la lámina.
 */

import { Apoyo, FichaDeFiltro, Marca, Pie, Ranura, titularDibujado, type MaquetaProps } from "./comun";

export function Cita(p: MaquetaProps) {
  const titular = titularDibujado(p.paso, p.tablero);
  return (
    <>
      <div className="tb-lam-cita">
        <Marca />
        {titular ? <span className="tb-lam-ceja" data-parte="1">{titular}</span> : null}
        {p.paso.filtro.length ? (
          <span className="tb-lam-ceja is-filtro" data-parte="1">
            <FichaDeFiltro filtro={p.paso.filtro} rotulo={p.rotuloDeFiltro} />
          </span>
        ) : null}
        <Ranura p={p} pieza={p.piezas.a} clase="is-cita" zoom={1} />
        <Apoyo texto={p.paso.apoyo} clase="is-cita" />
      </div>
      <Pie p={p} />
    </>
  );
}
