/**
 * Portada tipográfica: el titular y una sola cifra limpia del estudio, sus casos
 * (prototipo aprobado, `laminas.js`, `MAQ.portada`; `22-v16-rec-portada-*`). Sin el
 * tablero en miniatura detrás (V3) ni el dato de ponderación (W18), que va en
 * Metodología. Sin pie: la portada no se numera.
 */

import { formaDe } from "../../modelo/formasDeRecorrido";
import { formatoEntero } from "../../modelo/formato";
import { PortadaConForma } from "./aperturas";
import { Apoyo, Marca, titularDibujado, type MaquetaProps } from "./comun";

export function Portada(p: MaquetaProps) {
  const forma = formaDe(p.recorrido);
  if (forma !== "clasica") return <PortadaConForma p={p} forma={forma} />;
  const titular = titularDibujado(p.paso, p.tablero, p.recorrido);
  const nombre = p.recorrido.nombre.trim();
  // Si el titular es el nombre del recorrido (no hay otro), el nombre no se repite encima como ceja.
  const ceja = nombre && nombre !== titular.trim() ? nombre : "";
  const datos: [string, string][] = [];
  if (p.estudio.periodo) datos.push(["Trabajo de campo", p.estudio.periodo]);
  if (p.estudio.ambito) datos.push(["Ámbito", p.estudio.ambito]);
  const casos = p.estudio.casos;
  return (
    <div className={`tb-lam-portada${casos === null ? " sin-cifra" : ""}`}>
      <div className="tb-lam-portada-txt">
        <Marca />
        {ceja ? <span className="tb-lam-ceja" data-parte="1">{ceja}</span> : null}
        {titular ? <h2 className="tb-lam-titular is-portada" data-parte="1">{titular}</h2> : null}
        <Apoyo texto={p.paso.apoyo} clase="is-portada" parte={1} />
        {datos.length ? (
          <dl className="tb-lam-datos" data-parte="1">
            {datos.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
      {casos !== null ? (
        <div className="tb-lam-portada-cifra" data-parte="1">
          <b>{formatoEntero(casos)}</b>
          <span>{casos === 1 ? "caso" : "casos"}</span>
        </div>
      ) : null}
    </div>
  );
}
