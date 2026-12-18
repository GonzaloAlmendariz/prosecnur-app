/**
 * Portada tipográfica: el titular, quién la elaboró, por encargo de quién, la fecha y los logos en su columna
 * (prototipo aprobado, `laminas.js`, `MAQ.portada`; pedido de Gonzalo del 2026-12-18: los casos van en la ficha técnica
 * y al pie de los gráficos, no en la portada). Sin el tablero en miniatura detrás (V3) ni el dato de ponderación (W18),
 * que va en Metodología. Sin pie: la portada no se numera. Las demás formas, en `aperturas.tsx`.
 */

import { formaDe } from "../../modelo/formasDeRecorrido";
import { LogosDeApertura, PortadaConForma, hayLogosDeApertura, piezasDePortada } from "./aperturas";
import { Apoyo, Marca, type MaquetaProps } from "./comun";

export function Portada(p: MaquetaProps) {
  const forma = formaDe(p.recorrido);
  if (forma !== "clasica") return <PortadaConForma p={p} forma={forma} />;
  const { titular, ceja, creditos, fecha } = piezasDePortada(p);
  const conLogos = hayLogosDeApertura(p);
  return (
    <div className={`tb-lam-portada${conLogos ? "" : " sin-cifra"}`}>
      <div className="tb-lam-portada-txt">
        <Marca />
        {ceja ? <span className="tb-lam-ceja" data-parte="1">{ceja}</span> : null}
        {titular ? <h2 className="tb-lam-titular is-portada" data-parte="1">{titular}</h2> : null}
        <Apoyo texto={p.paso.apoyo} clase="is-portada" parte={1} />
        <dl className="tb-lam-datos" data-parte="1">
          {[...creditos, ["Fecha", fecha]].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      {conLogos ? (
        <div className="tb-lam-portada-cifra is-logos" data-parte="1">
          <LogosDeApertura p={p} clase="is-columna" />
        </div>
      ) : null}
    </div>
  );
}
