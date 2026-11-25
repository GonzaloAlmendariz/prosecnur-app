/**
 * Radar comparado con 2 o 3 grupos (tanda 4 del diseño de comparar gráficos; prototipo `dibujo-plano.js`,
 * `radarSuperpuesto`, captura `01-hoja-radar`): un contorno por grupo, en su color, sobre los mismos ejes, y el del Total
 * punteado en tinta. A la derecha, la tabla de cada eje con el Total en tenue y la cifra de cada grupo, con la muestra
 * de su línea, su nombre y sus casos arriba. Un grupo con base pequeña va con línea discontinua y sus casos en aviso.
 *
 * Lo que no se afirma (sección 6): el área, que depende del orden de los ejes. No calcula ninguna cifra: cada vértice
 * es la cifra que publica el motor, en la escala del indicador.
 */

import type { CSSProperties } from "react";
import type { BloqueProps, ContextoDeBloque } from "../../modelo/contratoVista";
import { formatoCasos, formatoDecimal, formatoEntero, formatoPorcentaje } from "../../modelo/formato";
import type { Celda, Resultado } from "../../modelo/tipos";
import { BloqueMarco, segunCarga } from "../BloqueMarco";
import { casosDelGrupo, encabezadoDeGrupo, tituloDeGrupo } from "../baseDeGrupo";
import { textoDeBase } from "../causas";
import { tonoSegmento, type Interaccion } from "../Cruce";
import { atenuada, useDetalleDelBloque } from "../detalleDelBloque";
import { EstadoVacio } from "../estados";
import { dibujable, posicionEnEscala, type EscalaDelIndicador } from "../indicador";
import { RotulosDeAnillos, tramosDelContorno } from "../Radar";
import { escalaDelRadar } from "../topeDelRadar";
import { TablaEquivalente } from "../Tabla";
import { anchoDeLosEjes, rotulosDeLasFilas, type BateriaComparada } from "./bateria";
import { celdaDe, type DatosComparados } from "./comparado";
import { Cifra, NotasDelComparado } from "./piezas";
import { interaccionDelComparado } from "./PuntosPorGrupo";
import { textoDeLaFila } from "./TablaComparada";
import "./comparado.css";
import "./radar.css";

const RADIO = 38;
const angulo = (i: number, n: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
const punto = (i: number, n: number, f: number) => ({ x: 50 + Math.cos(angulo(i, n)) * RADIO * f, y: 50 + Math.sin(angulo(i, n)) * RADIO * f });
const puntos = (idx: readonly number[], n: number, vals: readonly (number | null)[]) =>
  idx.map((i) => punto(i, n, vals[i] ?? 0)).map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");

/** Posición de 0 a 1 de cada vértice; `null` donde la cifra no se publica. */
const posiciones = (celdas: readonly (Celda | null | undefined)[], escala: EscalaDelIndicador): (number | null)[] =>
  celdas.map((c) => (c && dibujable(c) ? posicionEnEscala(c.valor, escala) : null));

/** Un contorno: cerrado si todos los vértices tienen cifra; si falta alguno, líneas que se cortan en él. */
function Contorno({ vals, clase, estilo, grupo }: { vals: readonly (number | null)[]; clase: string; estilo?: CSSProperties; grupo: string }) {
  const n = vals.length;
  const { cerrado, tramos } = tramosDelContorno(vals);
  return (
    <g className={clase} style={estilo} data-cmp-poligono={grupo}>
      {tramos.map((t, k) => (cerrado ? <polygon key={k} points={puntos(t, n, vals)} /> : <polyline key={k} points={puntos(t, n, vals)} />))}
      {vals.map((v, i) => {
        if (v === null) return null;
        const p = punto(i, n, v);
        return <circle key={i} className="tb-rsup-vertice" cx={p.x.toFixed(2)} cy={p.y.toFixed(2)} r={clase.includes("is-total") ? 0.7 : 1.3} />;
      })}
    </g>
  );
}

function Dibujo({ r, datos, contexto, ia, escala: deLaPregunta }: { r: Resultado; datos: DatosComparados; contexto: ContextoDeBloque; ia: Interaccion; escala: EscalaDelIndicador }) {
  const n = datos.filas.length;
  // En porcentaje, de 0 al escalón que alcanza a la mayor cifra del Total y de todos los grupos (`topeDelRadar.ts`):
  // un solo tope para que los contornos se comparen sobre la misma escala.
  const todas = [...datos.filas.map((f) => f.total), ...datos.grupos.flatMap((s) => datos.filas.map((f) => celdaDe(r, f.codigo, s.codigo, f.etiqueta)))];
  const escala = escalaDelRadar(deLaPregunta, todas.filter((c): c is Celda => !!c && dibujable(c)).map((c) => c.valor ?? 0));
  const total = posiciones(datos.filas.map((f) => f.total), escala);
  // El nombre de cada eje es la parte que lo distingue, y el dibujo deja a cada lado el ancho del más largo.
  const ejes = rotulosDeLasFilas(datos.filas);
  return (
    <span className="tb-rsup-marco" style={{ "--tb-rsup-rot": `${anchoDeLosEjes(ejes)}em` } as CSSProperties}>
      <span className="tb-rsup-dibujo">
        <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
          {[0.25, 0.5, 0.75, 1].map((f) => (
            <polygon key={f} className="tb-rsup-anillo" points={datos.filas.map((_x, i) => punto(i, n, f)).map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ")} />
          ))}
          {datos.filas.map((_x, i) => {
            const p = punto(i, n, 1);
            return <line key={i} className="tb-rsup-eje" x1="50" y1="50" x2={p.x.toFixed(2)} y2={p.y.toFixed(2)} />;
          })}
          {datos.grupos.map((s, j) => (
            <Contorno
              key={s.codigo}
              vals={posiciones(datos.filas.map((f) => celdaDe(r, f.codigo, s.codigo, f.etiqueta)), escala)}
              clase={`tb-rsup-serie${s.chica ? " is-chica" : ""}${atenuada(ia.resaltado, ia.segmento, s.codigo) ? " is-atenuado" : ""}`}
              estilo={tonoSegmento(contexto, ia.segmento, s.codigo, j)}
              grupo={String(j)}
            />
          ))}
          <Contorno vals={total} clase="tb-rsup-serie is-total" grupo="total" />
        </svg>
        <RotulosDeAnillos escala={escala} porcentaje={deLaPregunta.tipo === "proporcion"} n={n} radio={RADIO} />
        {datos.filas.map((f, i) => {
          const c = Math.cos(angulo(i, n));
          const alinear = Math.abs(c) < 0.25 ? "centro" : c > 0 ? "izquierda" : "derecha";
          // El nombre del eje de arriba (o de abajo) crece hacia afuera desde su punto: en dos líneas, centrado, bajaba
          // sobre el anillo exterior y su rótulo (barrido del 2026-11-25).
          const vertical = alinear !== "centro" ? undefined : Math.sin(angulo(i, n)) < 0 ? "arriba" : "abajo";
          const p = punto(i, n, vertical ? 1.08 : 1.16);
          return (
            <span key={`${f.codigo ?? "x"}-${i}`} className="tb-rsup-rot" data-alinear={alinear} data-vertical={vertical} style={{ left: `${p.x}%`, top: `${p.y}%` }} title={f.etiqueta}>
              {ejes[i]}
            </span>
          );
        })}
      </span>
    </span>
  );
}


export type RadarSuperpuestoProps = BloqueProps & { bateria: BateriaComparada };

export function RadarSuperpuesto({ bloque, carga, contexto, resaltado, alResaltar, bateria }: RadarSuperpuestoProps) {
  const crudo = carga.estado === "listo" ? carga.resultado : null;
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar);
  const ia = interaccionDelComparado(bloque, resaltado, alResaltar, marca);
  const { datos, r, escala } = bateria;
  const ejes = rotulosDeLasFilas(datos.filas);
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={crudo ? textoDeBase(crudo) : null} avisos={crudo?.avisos} flotante={detalle}>
      {segunCarga(
        carga,
        (res) => {
          if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          const eq = {
            columnas: ["Eje", ...(datos.total ? [encabezadoDeGrupo({ etiqueta: datos.total.rotulo, base: datos.total.base })] : []), ...datos.grupos.map(encabezadoDeGrupo)],
            filas: datos.filas.map((f) => [f.etiqueta, ...(datos.total ? [textoDeLaFila(f.total, datos.resultadoTotal ?? r, datos, contexto).lector] : []), ...datos.grupos.map((s) => textoDeLaFila(celdaDe(r, f.codigo, s.codigo, f.etiqueta), r, datos, contexto).lector)]),
          };
          return (
            <>
              <div className="tb-rsup" style={{ "--tb-cols": datos.grupos.length + 1, "--tb-filas": datos.filas.length } as CSSProperties} data-qa-geometry-group="comparado-radar" data-qa-geometry-contract="intrinsic">
                <Dibujo r={r} datos={datos} contexto={contexto} ia={ia} escala={escala} />
                <div className="tb-rsup-tabla" aria-hidden="true">
                  <div className="tb-rsup-fila is-cab">
                    <span />
                    <span className="tb-rsup-col is-total" title={datos.total ? `${datos.total.rotulo}${datos.total.base !== null ? `: ${formatoCasos(datos.total.base)}` : ""}` : undefined}>
                      <i className="tb-rsup-muestra is-total" />
                      <span className="tb-rsup-col-nombre">Total</span>
                      {datos.total?.base != null ? <small>{formatoEntero(datos.total.base)}</small> : null}
                    </span>
                    {datos.grupos.map((s, j) => (
                      <span key={s.codigo} className="tb-rsup-col" style={tonoSegmento(contexto, ia.segmento, s.codigo, j)} title={tituloDeGrupo(s)}>
                        <i className={`tb-rsup-muestra${s.chica ? " is-chica" : ""}`} />
                        <span className="tb-rsup-col-nombre">{s.etiqueta}</span>
                        {s.base !== null ? <small className={s.chica ? "tb-comparado-chica-casos" : undefined}>{s.chica || s.baseHasta != null ? casosDelGrupo(s.base, s.baseHasta) : formatoEntero(s.base)}</small> : null}
                      </span>
                    ))}
                  </div>
                  {datos.filas.map((f, i) => {
                    const tt = textoDeLaFila(f.total, datos.resultadoTotal ?? r, datos, contexto);
                    return (
                      <div key={`${f.codigo ?? "x"}-${i}`} className="tb-rsup-fila" data-ancla={f.codigo ?? undefined}>
                        <span className="tb-rsup-eje-rot" title={f.etiqueta}>
                          {ejes[i]}
                        </span>
                        <span className="tb-rsup-num is-total">{f.total ? <Cifra texto={tt.texto} lector={tt.lector} /> : null}</span>
                        {datos.grupos.map((s) => {
                          const t = textoDeLaFila(celdaDe(r, f.codigo, s.codigo, f.etiqueta), r, datos, contexto);
                          return (
                            <b key={s.codigo} className={`tb-rsup-num${s.chica ? " is-chica" : ""}`} title={t.causa ?? undefined}>
                              <Cifra texto={t.texto} lector={t.lector} />
                            </b>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
              <NotasDelComparado datos={datos} contexto={contexto} trama={false} />
              <TablaEquivalente titulo="Cifras del gráfico comparado" columnas={eq.columnas} filas={eq.filas} />
            </>
          );
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}
