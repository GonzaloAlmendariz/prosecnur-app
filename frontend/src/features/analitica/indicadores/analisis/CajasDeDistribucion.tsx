// Las cajas de Distribución (prototipo, captura 17-analisis-distribucion): una
// fila por grupo con la línea del mínimo al máximo, la caja del P25 al P75, la
// mediana y la media, todas sobre la misma escala, y a la derecha media,
// mediana y casos. Las cifras salen de la celda del resumen; una fila con base
// insuficiente lo dice en su lugar y no dibuja caja. Es un gráfico con rótulos,
// no una tabla de datos: para un lector de pantalla es una imagen cuya
// descripción dice cada grupo con sus cifras; las cifras completas están en la
// tabla "Datos del análisis".

import type { CSSProperties } from "react";

import { formatoNumero } from "../modeloDeIndicadores";
import type { FilaDeDistribucion } from "./modeloDeAnalisis";

function posicion(v: number, lo: number, span: number): string {
  return `${((v - lo) / span) * 100}%`;
}

export function CajasDeDistribucion({ filas, decimales }: { filas: readonly FilaDeDistribucion[]; decimales: number }) {
  const con = filas.filter((f) => f.estado === "ok" && f.minimo !== null && f.maximo !== null);
  if (!con.length) return null;
  const lo = Math.min(...con.map((f) => f.minimo as number));
  const hi = Math.max(...con.map((f) => f.maximo as number));
  const span = hi - lo || 1;
  const num = (v: number | null) => (v === null ? "-" : formatoNumero(v, decimales));
  const descripcion = filas.map((f) => {
    if (f.estado !== "ok" || f.minimo === null || f.maximo === null) {
      return `${f.nombre}: ${f.estado === "insuf" ? "base insuficiente" : "menos de 5 casos con valor"}`;
    }
    return `${f.nombre}: del mínimo ${num(f.minimo)} al máximo ${num(f.maximo)}, del P25 ${num(f.p25)} al P75 ${num(f.p75)}, mediana ${num(f.mediana)}, media ${num(f.media)}, ${f.n === null ? "menos de 5" : formatoNumero(f.n, 0)} casos`;
  }).join(". ");
  return (
    <div className="ind-cajas" role="img" aria-label={`Distribución por grupo. ${descripcion}.`}>
      <div className="ind-caja-fila ind-caja-fila--cabecera" aria-hidden="true">
        <span>Grupo</span>
        <span />
        <span>Media</span>
        <span>Mediana</span>
        <span>Casos</span>
      </div>
      <div aria-hidden="true" data-qa-geometry-group="analitica/analisis-cajas" data-qa-geometry-contract="equal">
        {filas.map((f) => {
          const dibuja = f.estado === "ok" && f.minimo !== null && f.maximo !== null;
          return (
            <div key={f.clave} className="ind-caja-fila" data-total={f.clave === "__total__" ? "" : undefined} data-qa-geometry-member>
              <span>{f.nombre}</span>
              <span className="ind-caja-pista">
                {dibuja ? (
                  <span className="ind-caja">
                    <i className="ind-caja-linea" style={{ "--ind-desde": posicion(f.minimo as number, lo, span), "--ind-hasta": posicion(f.maximo as number, lo, span) } as CSSProperties} />
                    {f.p25 !== null && f.p75 !== null ? (
                      <i className="ind-caja-cuerpo" style={{ "--ind-desde": posicion(f.p25, lo, span), "--ind-hasta": posicion(f.p75, lo, span) } as CSSProperties} />
                    ) : null}
                    {f.mediana !== null ? <i className="ind-caja-mediana" style={{ "--ind-en": posicion(f.mediana, lo, span) } as CSSProperties} /> : null}
                    {f.media !== null ? <i className="ind-caja-media" style={{ "--ind-en": posicion(f.media, lo, span) } as CSSProperties} /> : null}
                  </span>
                ) : (
                  <span className="ind-dist-sin">{f.estado === "insuf" ? "Base insuficiente" : "Menos de 5 casos con valor"}</span>
                )}
              </span>
              <span>{dibuja ? num(f.media) : ""}</span>
              <span>{dibuja ? num(f.mediana) : ""}</span>
              <span>{f.n === null ? "Menos de 5" : formatoNumero(f.n, 0)}</span>
            </div>
          );
        })}
      </div>
      <p className="ind-leyenda ind-leyenda--cajas">
        <span><i data-marca="caja" />Del P25 al P75</span>
        <span><i data-marca="mediana" />Mediana</span>
        <span><i data-marca="media" />Media</span>
        <span>La línea va del mínimo al máximo.</span>
      </p>
    </div>
  );
}
