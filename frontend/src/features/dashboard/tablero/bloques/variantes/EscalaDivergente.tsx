/**
 * Barras divergentes: la escala centrada en el punto neutro (variante `divergente`, `modelo/varianteDeBloque.ts`). Una
 * fila por pregunta, como la escala apilada, con la misma leyenda arriba; la geometría sale de `divergente.ts`. Una fila
 * con conteos o sin cifra cae a la escala apilada de siempre, que sabe decirlo. No calcula ninguna cifra.
 */

import { useRef, type CSSProperties, type ReactNode } from "react";
import type { BloqueProps } from "../../modelo/contratoVista";
import { formatoCasos, formatoDecimal, formatoEntero, formatoPorcentaje } from "../../modelo/formato";
import { BloqueMarco, segunCarga } from "../BloqueMarco";
import { causaDelResultado, situacionDelResultado, tituloSinCifra } from "../causas";
import { atenuada, useDetalleDelBloque } from "../detalleDelBloque";
import { Escala } from "../Escala";
import { EstadoSinCifra, EstadoVacio } from "../estados";
import { esResidual, noSustantivasDe } from "../opcionesResiduales";
import { baseDePartes, nombreDePregunta, partesDe } from "../partes";
import { useBarrasEnLaCelda } from "../BarrasEnLaCelda";
import { cifraConPorcentaje, cifraPegada } from "../TramosApilados";
import { conTopTwoBox, nombreDeLaColumna, opcionesDeCeldas, topTwoBox } from "../topTwoBox";
import { enLaPista, extremos, filaDivergente } from "./divergente";
import "../variantes.css";

/** Ancho mínimo, en proporción de la pista, para escribir la cifra dentro del tramo. */
const CON_CIFRA = 0.06;

/**
 * La lista de enunciados. Se monta con las cifras: en su celda, los que no caben salen enteros desde abajo y el cuerpo
 * dice "y N más" (`BarrasEnLaCelda.ts`), como las barras.
 */
function ListaEnLaCelda({ activo, className, style, grupo, children }: { activo: boolean; className: string; style: CSSProperties; grupo: string; children: ReactNode }) {
  const lista = useRef<HTMLOListElement>(null);
  useBarrasEnLaCelda(lista, activo);
  return (
    <ol ref={lista} className={className} style={style} data-qa-geometry-group={grupo} data-qa-geometry-contract="intrinsic">
      {children}
    </ol>
  );
}

export function EscalaDivergente(props: BloqueProps) {
  const { bloque, carga, contexto, resaltado, alResaltar } = props;
  const r = carga.estado === "listo" ? carga.resultado : null;
  const lectura = r ? partesDe(bloque, r) : null;
  const partes = lectura?.estado === "partes" ? lectura.partes : [];
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar);
  // Conteos o una pregunta sin cifra: la escala apilada lo dice con su causa.
  if (r && (lectura?.estado !== "partes" || partes.some((p) => situacionDelResultado(p.resultado) === "conteos"))) return <Escala {...props} />;
  const bases = partes.map((p) => p.resultado.base).filter((b): b is number => b !== null);
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={r ? baseDePartes(bases, formatoCasos, formatoEntero) : null} avisos={r ? [...r.avisos, ...r.partes.flatMap((p) => p.resultado.avisos)] : []} flotante={detalle}>
      {segunCarga(
        carga,
        (res) => {
          if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene preguntas elegidas." />;
          if (partes.every((p) => situacionDelResultado(p.resultado) === "sin_cifra")) {
            return <EstadoSinCifra titulo={tituloSinCifra(partes[0].resultado)} causa={causaDelResultado(partes[0].resultado, contexto.minimo)} />;
          }
          const filas = partes.map((p) => {
            const noSustantivas = noSustantivasDe(contexto, p.clave);
            return { parte: p, fila: filaDivergente(p.resultado.celdas, (c) => esResidual(c, noSustantivas)) };
          });
          const e = extremos(filas.map((f) => f.fila));
          const primera = filas.find((f) => f.fila.tramos.length) ?? filas[0];
          const leyenda = primera ? [...primera.fila.tramos].sort((a, b) => a.desde - b.desde) : [];
          const sola = partes.length === 1;
          const conResto = filas.some((f) => f.fila.residuales.length > 0);
          // Top Two Box a la derecha (`topTwoBox.ts`); se apaga en un bloque angosto (CSS, `con-ttb`).
          const primeraParte = partes.find((p) => p.resultado.celdas.length) ?? partes[0];
          const ttb = !!primeraParte && conTopTwoBox(bloque, opcionesDeCeldas(primeraParte.resultado.celdas, noSustantivasDe(contexto, primeraParte.clave)));
          return (
            <>
              <ul className="tb-escala-ley" aria-label="Opciones">
                {leyenda.map((t, i) => (
                  <li key={`${t.celda.codigo ?? "x"}-${i}`} style={{ "--tb-tono": t.tono } as CSSProperties} title={t.celda.etiqueta || undefined}>
                    <i aria-hidden="true" />
                    {t.celda.etiqueta}
                  </li>
                ))}
                {/* Las residuales van aparte, en gris, a la derecha de cada fila. */}
                {[...new Set(filas.flatMap((f) => f.fila.residuales.map((c) => c.etiqueta)))].map((e) => (
                  <li key={`resto-${e}`} className="is-resto" style={{ "--tb-tono": "var(--pulso-tablero-cat-residual)" } as CSSProperties}>
                    <i aria-hidden="true" />
                    {e}
                  </li>
                ))}
              </ul>
              {ttb ? (
                <p className="tb-escala-cab-total is-ttb">
                  <span>{nombreDeLaColumna(primeraParte?.resultado.celdas ?? [], noSustantivasDe(contexto, primeraParte?.clave ?? null))}</span>
                </p>
              ) : null}
              <ListaEnLaCelda activo={contexto.modo !== "lamina"} className={`tb-div${conResto ? " con-resto" : ""}${ttb ? " con-ttb" : ""}`} style={{ "--tb-div-centro": `${((e.izquierda / e.total) * 100).toFixed(3)}%` } as CSSProperties} grupo={`divergente-${bloque.id}`}>
                {filas.map(({ parte, fila }) => {
                  const nombre = sola ? null : nombreDePregunta(bloque, parte, contexto.rotulos);
                  const r2 = parte.resultado;
                  const sinCifra = situacionDelResultado(r2) === "sin_cifra";
                  return (
                    <li key={parte.clave} className={`tb-div-fila${nombre ? "" : " sin-rot"}`} data-ancla={nombre ? parte.clave : undefined}>
                      {nombre ? <span className="tb-escala-rot" title={nombre}>{nombre}</span> : null}
                      {sinCifra ? (
                        <span className="tb-escala-pista is-vacia">{causaDelResultado(r2, contexto.minimo)}</span>
                      ) : (
                        <span className="tb-div-pista" role="img" aria-label={`${nombre ? `${nombre}: ` : ""}${fila.tramos.map((t) => `${t.celda.etiqueta} ${formatoPorcentaje(t.celda.valor)}`).join(", ")}`}>
                          <i className="tb-div-eje" aria-hidden="true" />
                          {fila.tramos.map((t, i) =>
                            t.ancho > 0 ? (() => {
                              const pos = enLaPista(t, e);
                              return (
                              <span
                                key={`${t.celda.codigo ?? "x"}-${i}`}
                                className={`tb-div-tramo${atenuada(resaltado, parte.clave, t.celda.codigo) ? " is-atenuado" : ""}`}
                                style={{ "--tb-tono": t.tono, left: `${pos.left.toFixed(3)}%`, width: `${pos.width.toFixed(3)}%` } as CSSProperties}
                                title={`${t.celda.etiqueta}: ${formatoPorcentaje(t.celda.valor)}`}
                                {...marca({ celda: t.celda, resultado: r2, categoria: alResaltar && t.celda.codigo !== null ? { variable: parte.clave, codigo: t.celda.codigo } : null }, false)}
                              >
                                {t.ancho / e.total >= CON_CIFRA ? (
                                  <>
                                    <span className="tb-div-cifra is-larga">{cifraConPorcentaje(formatoDecimal(t.ancho * 100, 0))}</span>
                                    <span className="tb-div-cifra is-corta">{cifraPegada(cifraConPorcentaje(formatoDecimal(t.ancho * 100, 0)))}</span>
                                  </>
                                ) : null}
                              </span>
                              );
                            })() : null,
                          )}
                        </span>
                      )}
                      {conResto ? (
                        <span className="tb-div-resto">
                          {fila.residuales.map((c, i) => (
                            <span key={`${c.codigo ?? "x"}-${i}`} title={c.etiqueta || undefined}>
                              {c.estado === "publicable" && c.valor !== null ? formatoPorcentaje(c.valor, 0) : ""}
                              <span className="tb-solo-lector">{` ${c.etiqueta}`}</span>
                            </span>
                          ))}
                        </span>
                      ) : null}
                      {ttb ? (() => {
                        const v = sinCifra ? null : topTwoBox(r2.celdas, noSustantivasDe(contexto, parte.clave));
                        return <b className="tb-escala-total is-ttb">{v === null ? "" : formatoPorcentaje(v, 0)}</b>;
                      })() : null}
                    </li>
                  );
                })}
              </ListaEnLaCelda>
            </>
          );
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}
