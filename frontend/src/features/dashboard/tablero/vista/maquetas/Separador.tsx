/**
 * Separador de sección: número grande, "Sección 1 de 4", titular y las láminas que
 * siguen hasta el próximo separador (prototipo aprobado, `MAQ.separador`;
 * `22-v14-rec2-*-separador`). Sin el tablero de fondo (V3).
 */

import { formaDe } from "../../modelo/formasDeRecorrido";
import { dosCifras, numeroDeSeparador, titularesDeLaSeccion } from "../../modelo/maquetas";
import { SeparadorConForma } from "./aperturas";
import { Apoyo, Pie, titularDibujado, type MaquetaProps } from "./comun";

export function Separador(p: MaquetaProps) {
  const forma = formaDe(p.recorrido);
  if (forma !== "clasica") return <SeparadorConForma p={p} forma={forma} />;
  const { n, de } = numeroDeSeparador(p.recorrido.pasos, p.paso.id);
  const siguen = titularesDeLaSeccion(p.recorrido.pasos, p.paso.id);
  const titular = titularDibujado(p.paso, p.tablero);
  return (
    <>
      {n ? <span className="tb-lam-sep-num" aria-hidden="true">{dosCifras(n)}</span> : null}
      <div className="tb-lam-sep">
        <span className="tb-lam-ceja" data-parte="1">{n ? `Sección ${n} de ${de}` : "Sección"}</span>
        {titular ? <h2 className="tb-lam-titular is-sep" data-parte="1">{titular}</h2> : null}
        <Apoyo texto={p.paso.apoyo} clase="is-sep" parte={1} />
        {siguen.length ? (
          <ol className="tb-lam-sep-lista" data-parte="2">
            {siguen.map((t, i) => <li key={`${i}-${t}`}>{t}</li>)}
          </ol>
        ) : null}
      </div>
      <Pie p={p} />
    </>
  );
}
