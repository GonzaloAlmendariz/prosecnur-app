// El recuadro "Formato X" del inspector de la lámina (escena 4 del prototipo): cuatro rasgos del formato vigente
// dibujados en chico (barras o columnas, decimales, texto y lugar de la base, guías o barra de fondo).

import type { CSSProperties } from "react";
import { rasgosDeFormato, type AparienciaFormato, type RasgoFormato } from "./modeloFormato";
import "./formato.css";

const PISTA = "#e3e7ef";
const GUIA = "#cccccc";
const BASE = "#666666";
const LINEA = "#bbbbbb";

function Dibujo({ f, r }: { f: AparienciaFormato; r: RasgoFormato }) {
  const g = f.graf;
  const L = f.lamina;
  let cuerpo;
  if (r.clave === "forma") {
    if (r.forma === "columnas") {
      cuerpo = <><rect x={4} y={5} width={5} height={12} fill={g.principal} /><rect x={12} y={9} width={5} height={8} fill={g.principal} /><rect x={20} y={13} width={5} height={4} fill={g.principal} /></>;
    } else if (r.forma === "torta" || r.forma === "dona") {
      cuerpo = <>
        <circle cx={15} cy={10} r={8} fill={g.categorias[1] ?? g.principal} />
        <path d="M15 10 L15 2 A8 8 0 0 1 22.6 12.5 Z" fill={g.principal} />
        {r.forma === "dona" && <circle cx={15} cy={10} r={4.4} fill="#ffffff" />}
      </>;
    } else {
      cuerpo = <>{g.pista && <><rect x={3} y={3} width={22} height={4} fill={PISTA} /><rect x={3} y={11} width={22} height={4} fill={PISTA} /></>}
        <rect x={3} y={3} width={16} height={4} fill={g.principal} /><rect x={3} y={11} width={9} height={4} fill={g.principal} /></>;
    }
  } else if (r.clave === "decimales") {
    cuerpo = <text x={15} y={14} textAnchor="middle" fontSize={9} fontWeight={700} fill={g.cifras}>{g.decimales ? "4.0%" : "4%"}</text>;
  } else if (r.clave === "base") {
    cuerpo = <><rect x={L.base.lugar === "pie-der" ? 14 : 2} y={12} width={14} height={2.5} fill={BASE} />{L.pieLinea && <line x1={0} y1={17} x2={30} y2={17} stroke={LINEA} />}</>;
  } else {
    cuerpo = g.guias
      ? <><line x1={5} y1={2} x2={5} y2={18} stroke={GUIA} /><line x1={15} y1={2} x2={15} y2={18} stroke={GUIA} /><line x1={25} y1={2} x2={25} y2={18} stroke={GUIA} /></>
      : <><rect x={3} y={7} width={24} height={6} fill={PISTA} /><rect x={3} y={7} width={12} height={6} fill={g.principal} /></>;
  }
  return <svg viewBox="0 0 30 20" aria-hidden="true" focusable="false">{cuerpo}</svg>;
}

/** `n`: la n de la base de la lámina, ya formateada; `graficador`: el de la ranura activa, que decide qué rasgos van. */
export function RasgosDelFormato({ f, n, graficador, decimalesPropios }: { f: AparienciaFormato; n?: string | null; graficador?: string | null; decimalesPropios?: boolean }) {
  return (
    <section className="pulso-formato-rasgos" aria-label={`Formato ${f.nombre}`} style={{ "--formato-principal": f.graf.principal } as CSSProperties}
      data-qa-geometry-group="graficos/formato-rasgos" data-qa-geometry-contract="intrinsic">
      <span className="pulso-formato-rasgos-rotulo" aria-hidden="true">Formato {f.nombre}</span>
      <ul className="pulso-formato-rasgos-lista" data-qa-geometry-group="graficos/formato-rasgos-lista" data-qa-geometry-contract="equal">
        {rasgosDeFormato(f, n, graficador, decimalesPropios).map((r) => (
          <li key={r.clave} className="pulso-formato-rasgo" data-qa-geometry-member data-rasgo={r.clave}>
            <Dibujo f={f} r={r} />
            <span>{r.texto}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
