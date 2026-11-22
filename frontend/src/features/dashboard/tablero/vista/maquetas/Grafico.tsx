/**
 * Gráfico a toda lámina y Gráfico y texto (prototipo aprobado, `MAQ.grafico`,
 * `MAQ['grafico-texto']`; `22-v14-rec2-*-grafico`, `22-v18-rec2-x2-*`).
 *
 * Un gráfico de una pregunta con pocas filas no deja media lámina en blanco (X2): va
 * en dos columnas con su cifra principal grande al lado. En Gráfico y texto, sin
 * texto de apoyo, el lado lleva esa cifra además de la pregunta; sin nada que poner
 * al lado (y fuera del editor), la lámina se compone como gráfico a toda lámina.
 */

import type { CSSProperties } from "react";
import { FILAS_DE_GRAFICO_CORTO } from "../../modelo/maquetas";
import { Apoyo, Cabecera, Pie, preguntaDe, Ranura, type MaquetaProps } from "./comun";

/** ¿El gráfico tiene pocas filas? Lo dice su resultado, cuando ya llegó. */
export function esCorto(p: MaquetaProps): boolean {
  const carga = p.cargas.a;
  if (!p.piezas.corta || carga?.estado !== "listo" || !carga.resultado) return false;
  return carga.resultado.celdas.length > 0 && carga.resultado.celdas.length <= FILAS_DE_GRAFICO_CORTO;
}

export function Grafico(p: MaquetaProps) {
  if (esCorto(p)) {
    return (
      <>
        <Cabecera p={p} />
        <div className="tb-lam-cuerpo is-corto">
          <Ranura p={p} pieza={p.piezas.a} clase="is-grafico is-centrado" zoom={1.45} />
          <div className="tb-lam-lado" data-parte="2">
            <Ranura p={p} pieza={p.piezas.corta} clase="is-cifra is-chica" />
          </div>
        </div>
        <Apoyo texto={p.paso.apoyo} clase="is-lectura" />
        <Pie p={p} />
      </>
    );
  }
  return (
    <>
      <Cabecera p={p} />
      <div className="tb-lam-cuerpo is-grafico">
        <Ranura p={p} pieza={p.piezas.a} clase="is-grafico" zoom={1.3} />
      </div>
      <Apoyo texto={p.paso.apoyo} clase="is-lectura" />
      <Pie p={p} />
    </>
  );
}

/** Proporción del gráfico en una lámina partida: la guardada o la de partida (0.64). */
export function division(valor: number | null, partida: number): CSSProperties {
  const d = Math.round((valor ?? partida) * 100);
  return { "--lam-div-a": `${d}fr`, "--lam-div-b": `${100 - d}fr` } as CSSProperties;
}

export function GraficoTexto(p: MaquetaProps) {
  const pregunta = preguntaDe(p.piezas.a, p.tablero, p.enunciados);
  const apoyo = p.paso.apoyo.trim();
  const conCifra = Boolean(p.piezas.corta) && !apoyo;
  if (!pregunta && !apoyo && !conCifra && p.modo !== "escenario") return <Grafico {...p} />;
  return (
    <>
      <Cabecera p={p} />
      <div className={`tb-lam-cuerpo is-dos${p.piezas.a?.vista.tipo === "radar" ? " con-radar" : ""}`} style={division(p.paso.division, 0.64)}>
        <Ranura p={p} pieza={p.piezas.a} clase={esCorto(p) ? "is-grafico is-centrado" : "is-grafico"} zoom={esCorto(p) ? 1.45 : 1.2} />
        <div className="tb-lam-lado" data-parte="3">
          {conCifra ? <Ranura p={p} pieza={p.piezas.corta} clase="is-cifra is-chica" /> : null}
          {pregunta ? <p className="tb-lam-pregunta">{pregunta}</p> : null}
          <Apoyo texto={apoyo} />
        </div>
      </div>
      <Pie p={p} />
    </>
  );
}
