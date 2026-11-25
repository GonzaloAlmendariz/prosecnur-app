/**
 * Tabla comparada (tanda 4 del diseño de comparar gráficos; prototipo `dibujo-cifras.js`, `D.tabla`, capturas
 * `01-hoja-tabla`): la columna del Total primero, en tenue, y una columna por grupo con su nombre y sus casos arriba;
 * las cifras de los grupos en negrita (en peso normal la de un grupo con base pequeña). En una tabla de una pregunta,
 * una fila por respuesta; en una de varias preguntas, una fila por pregunta con la cifra de lo que se compara.
 *
 * Es una tabla de verdad: el lector de pantalla la recorre con sus encabezados. No calcula ninguna cifra.
 */

import { useRef, type CSSProperties } from "react";
import type { BloqueProps, ContextoDeBloque } from "../../modelo/contratoVista";
import { formatoCasos, formatoDecimal, formatoEntero, formatoPorcentaje } from "../../modelo/formato";
import type { Celda, Resultado } from "../../modelo/tipos";
import { BloqueMarco, segunCarga } from "../BloqueMarco";
import { casosDelGrupo, tituloDeGrupo } from "../baseDeGrupo";
import { causaDelResultado, leyendaDeFilasSinCifra, textoDeBase, tituloSinCifra } from "../causas";
import { resultadoSinCifra } from "./sinCifra";
import { atenuada, useDetalleDelBloque } from "../detalleDelBloque";
import { EstadoSinCifra, EstadoVacio, LeyendaDeEstados } from "../estados";
import { repartirEnBloques, useTablaQueCabe } from "./anchoDeTabla";
import { celdaDe, type DatosComparados, type GrupoComparado } from "./comparado";
import { Cifra, NotasDelComparado, textoDeCifra } from "./piezas";
import { interaccionDelComparado } from "./PuntosPorGrupo";
import { partesQueDistinguen } from "../../modelo/rotulos";
import "./comparado.css";
import "./tabla.css";

const publicable = (c: Celda | null | undefined): c is Celda & { valor: number } => !!c && c.estado === "publicable" && c.valor !== null;

/** La cifra de una celda: un promedio con dos decimales o el porcentaje; sin cifra, lo que dice la cifra destacada. */
export function textoDeLaFila(c: Celda | null | undefined, r: Resultado, datos: Pick<DatosComparados, "escala">, contexto: ContextoDeBloque): { texto: string | null; causa: string | null; lector: string } {
  if (publicable(c)) {
    const texto = datos.escala?.tipo === "promedio" ? formatoDecimal(c.valor, 2) : formatoPorcentaje(c.valor);
    return { texto, causa: null, lector: texto };
  }
  const t = textoDeCifra(c ?? undefined, r, 1, contexto);
  return { texto: t.texto, causa: t.causa, lector: t.lector };
}

export type TablaComparadaProps = BloqueProps & { datos: DatosComparados; r?: Resultado };

export function TablaComparada({ bloque, carga, contexto, resaltado, alResaltar, datos, r: propio }: TablaComparadaProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar);
  const ia = interaccionDelComparado(bloque, resaltado, alResaltar, marca);
  const varias = (bloque.consulta?.variables.length ?? 0) > 1;
  // Con muchos grupos, la tabla cede el ancho de sus columnas, baja la letra y, si aun así no cabe, se parte en dos.
  const marco = useRef<HTMLDivElement | null>(null);
  const firma = `${datos.grupos.map((g) => g.etiqueta).join("|")}#${datos.filas.map((f) => f.etiqueta).join("|")}`;
  const ajuste = useTablaQueCabe(marco, firma, datos.grupos.length);
  const bloques = repartirEnBloques(datos.grupos, ajuste.bloques);
  // Preguntas que comparten el comienzo ("¿Cuánta confianza tiene usted en…"): cada fila lleva la parte que la distingue,
  // la misma en los dos bloques de una tabla partida; el enunciado entero queda en su title.
  const rotulos = varias ? partesQueDistinguen(datos.filas.map((f, i) => ({ clave: String(i), enunciado: f.etiqueta }))) : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={r ? textoDeBase(r) : null} avisos={r?.avisos} flotante={detalle}>
      {segunCarga(
        carga,
        (crudo) => {
          const res = propio ?? crudo;
          if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          // Con partes, la base y las celdas viajan en cada parte: la situación se decide sobre ellas.
          const sinCifra = resultadoSinCifra(crudo ?? res);
          if (sinCifra) return <EstadoSinCifra titulo={tituloSinCifra(sinCifra)} causa={causaDelResultado(sinCifra, contexto.minimo)} />;
          return (
            <>
              {/* Si las dos tablas no caben en el alto, el marco se desplaza a la vista (su propia barra): nada queda cortado. */}
              <div ref={marco} className="tb-tabla-cmp-marco" data-tb-lista="" data-bloques={ajuste.bloques} style={{ "--tb-filas": datos.filas.length } as CSSProperties}>
                {bloques.map((grupos: GrupoComparado[], b) => (
                // Cada tabla reparte su ancho entre sus propias columnas: la del segundo bloque no hereda las del primero.
                <table key={b} className="tb-tabla-cmp" style={{ "--tb-cols": grupos.length + 1 } as CSSProperties} data-qa-geometry-group={b === 0 ? "comparado-tabla" : `comparado-tabla-${b + 1}`} data-qa-geometry-contract="intrinsic">
                  <thead>
                    <tr>
                      <th scope="col" className="tb-tabla-cmp-esquina">
                        <span className="tb-solo-lector">{varias ? "Pregunta" : "Opción"}</span>
                      </th>
                      <th scope="col" className="is-num is-total" title={datos.total ? `${datos.total.rotulo}${datos.total.base !== null ? `: ${formatoCasos(datos.total.base)}` : ""}` : undefined}>
                        <span className="tb-tabla-cmp-nombre">Total</span>
                        {datos.total?.base != null ? <small>{formatoEntero(datos.total.base)}</small> : null}
                      </th>
                      {grupos.map((s) => (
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
                              {rotulos?.get(String(i)) ?? f.etiqueta}
                            </span>
                          </th>
                          <td className="is-num is-total" title={tt.causa ?? undefined}>
                            <Cifra texto={tt.texto} lector={tt.lector} />
                          </td>
                          {grupos.map((s) => {
                            const c = celdaDe(res, f.codigo, s.codigo, f.etiqueta);
                            const t = textoDeLaFila(c, res, datos, contexto);
                            const m = c && !varias ? ia.marca({ celda: { ...c, etiqueta: `${f.etiqueta}, ${s.etiqueta}` }, resultado: res, categoria: null }, false) : {};
                            return (
                              <td key={s.codigo} className={`is-num${s.chica ? " is-chica" : ""}`} title={t.causa ?? undefined} {...m}>
                                <Cifra texto={t.texto} lector={t.lector} />
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                ))}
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
