/**
 * Tabla comparada (tanda 4 del diseño de comparar gráficos; prototipo `dibujo-cifras.js`, `D.tabla`, capturas
 * `01-hoja-tabla`): la columna del Total primero, en tenue, y una columna por grupo con su nombre y sus casos arriba;
 * las cifras de los grupos en negrita (en peso normal la de un grupo con base pequeña). En una tabla de una pregunta,
 * una fila por respuesta; en una de varias preguntas, una fila por pregunta con la cifra de lo que se compara.
 *
 * Es una tabla de verdad: el lector de pantalla la recorre con sus encabezados. No calcula ninguna cifra.
 */

import type { CSSProperties } from "react";
import type { BloqueProps, ContextoDeBloque } from "../../modelo/contratoVista";
import { formatoCasos, formatoDecimal, formatoEntero, formatoPorcentaje } from "../../modelo/formato";
import type { Celda, Resultado } from "../../modelo/tipos";
import { BloqueMarco, segunCarga } from "../BloqueMarco";
import { casosDelGrupo, tituloDeGrupo } from "../baseDeGrupo";
import { causaDelResultado, leyendaDeFilasSinCifra, situacionDelResultado, textoDeBase, tituloSinCifra } from "../causas";
import { atenuada, useDetalleDelBloque } from "../detalleDelBloque";
import { EstadoSinCifra, EstadoVacio, LeyendaDeEstados } from "../estados";
import { celdaDe, type DatosComparados } from "./comparado";
import { Cifra, NotasDelComparado, textoDeCifra } from "./piezas";
import { interaccionDelComparado } from "./PuntosPorGrupo";
import "./comparado.css";
import "./tabla.css";

const publicable = (c: Celda | null | undefined): c is Celda & { valor: number } => !!c && c.estado === "publicable" && c.valor !== null;

/** La cifra de una celda: un promedio con dos decimales o el porcentaje; sin cifra, lo que dice la cifra destacada. */
export function textoDeLaFila(c: Celda | null | undefined, r: Resultado, datos: Pick<DatosComparados, "escala">, contexto: ContextoDeBloque): { texto: string | null; causa: string | null } {
  if (publicable(c)) return { texto: datos.escala?.tipo === "promedio" ? formatoDecimal(c.valor, 2) : formatoPorcentaje(c.valor), causa: null };
  const t = textoDeCifra(c ?? undefined, r, 1, contexto);
  return { texto: t.texto, causa: t.causa };
}

export type TablaComparadaProps = BloqueProps & { datos: DatosComparados; r?: Resultado };

export function TablaComparada({ bloque, carga, contexto, resaltado, alResaltar, datos, r: propio }: TablaComparadaProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar);
  const ia = interaccionDelComparado(bloque, resaltado, alResaltar, marca);
  const varias = (bloque.consulta?.variables.length ?? 0) > 1;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={r ? textoDeBase(r) : null} avisos={r?.avisos} flotante={detalle}>
      {segunCarga(
        carga,
        (crudo) => {
          const res = propio ?? crudo;
          if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          if (situacionDelResultado(crudo ?? res) === "sin_cifra" && (crudo ?? res).base === null) return <EstadoSinCifra titulo={tituloSinCifra(crudo ?? res)} causa={causaDelResultado(crudo ?? res, contexto.minimo)} />;
          return (
            <>
              <div className="tb-tabla-cmp-marco" style={{ "--tb-filas": datos.filas.length, "--tb-cols": datos.grupos.length + 1 } as CSSProperties}>
                <table className="tb-tabla-cmp" data-qa-geometry-group="comparado-tabla" data-qa-geometry-contract="intrinsic">
                  <thead>
                    <tr>
                      <th scope="col" className="tb-tabla-cmp-esquina">
                        <span className="tb-solo-lector">{varias ? "Pregunta" : "Opción"}</span>
                      </th>
                      <th scope="col" className="is-num is-total" title={datos.total ? `${datos.total.rotulo}${datos.total.base !== null ? `: ${formatoCasos(datos.total.base)}` : ""}` : undefined}>
                        <span className="tb-tabla-cmp-nombre">Total</span>
                        {datos.total?.base != null ? <small>{formatoEntero(datos.total.base)}</small> : null}
                      </th>
                      {datos.grupos.map((s) => (
                        <th key={s.codigo} scope="col" className={`is-num${atenuada(ia.resaltado, ia.segmento, s.codigo) ? " is-atenuado" : ""}`} title={tituloDeGrupo(s)}>
                          <span className="tb-tabla-cmp-nombre">{s.etiqueta}</span>
                          {s.base !== null ? <small className={s.chica ? "tb-comparado-chica-casos" : undefined}>{s.chica || s.baseHasta != null ? casosDelGrupo(s.base, s.baseHasta) : formatoEntero(s.base)}</small> : null}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {datos.filas.map((f, i) => {
                      const tt = textoDeLaFila(f.total, datos.resultadoTotal ?? res, datos, contexto);
                      return (
                        <tr key={`${f.codigo ?? "x"}-${i}`} className={atenuada(ia.resaltado, ia.variable, f.codigo) ? "is-atenuado" : undefined} data-ancla={f.codigo ?? undefined}>
                          <th scope="row">
                            <span className="tb-tabla-cmp-rot" title={f.etiqueta || undefined}>
                              {f.etiqueta}
                            </span>
                          </th>
                          <td className="is-num is-total" title={tt.causa ?? undefined}>
                            {f.total ? <Cifra texto={tt.texto} /> : null}
                          </td>
                          {datos.grupos.map((s) => {
                            const c = celdaDe(res, f.codigo, s.codigo, f.etiqueta);
                            const t = textoDeLaFila(c, res, datos, contexto);
                            const m = c && !varias ? ia.marca({ celda: { ...c, etiqueta: `${f.etiqueta}, ${s.etiqueta}` }, resultado: res, categoria: null }, false) : {};
                            return (
                              <td key={s.codigo} className={`is-num${s.chica ? " is-chica" : ""}`} title={t.causa ?? undefined} {...m}>
                                <Cifra texto={t.texto} />
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <NotasDelComparado datos={datos} contexto={contexto} trama={false} />
              <LeyendaDeEstados texto={leyendaDeFilasSinCifra(crudo ?? res, contexto.minimo)} />
            </>
          );
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}
