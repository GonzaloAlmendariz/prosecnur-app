/**
 * Cruce: una pregunta partida por las categorías de otra (el segmento), como
 * barras apiladas al 100 % por segmento o como barras agrupadas por opción
 * (prototipo aprobado, `bloques.js`, `cruce`; `22-v18-lec-hab-acrconta-segmento`).
 *
 * El resultado es el `cruce` de R: una celda por opción y segmento, con la
 * base de cada segmento en `denominador`. Por segmento:
 * - publicable: un tramo o una barra por opción con su porcentaje de R;
 * - conteos (base de 5 a 29): el número de casos de cada opción, sin tramos
 *   proporcionales (ADR 0151 §7);
 * - sin cifra: la causa dentro de la pista.
 * Cada segmento declara su base junto a su nombre; el pie, la base del cruce.
 *
 * Un cruce admite un solo filtro (tope de dos preguntas por cifra): con dos,
 * el pie dice cuál no se aplica (avisos `sin_segundo_filtro` o la nota de
 * filtros). No calcula nada.
 */

import { faltaEnLaConsulta } from "../modelo/consultaIncompleta";
import { useRef, type CSSProperties } from "react";
import { useBarrasEnLaCelda } from "./BarrasEnLaCelda";
import type { BloqueProps, ContextoDeBloque, Resaltado } from "../modelo/contratoVista";
import { atenuada, useDetalleDelBloque, type MarcaDelDetalle, type PropsDeMarca } from "./detalleDelBloque";
import { formatoCasos, formatoDecimal, formatoEntero, formatoPorcentaje } from "../modelo/formato";
import type { Bloque, Celda, Resultado } from "../modelo/tipos";
import { nombreDeLaColumna, topTwoBoxDelGrupo } from "./topTwoBox";
import { BloqueMarco, segunCarga } from "./BloqueMarco";
import { causaCortaDeFila, causaDelResultado, leyendaDeFilasSinCifra, pieDelCruce, situacionDelResultado, tituloSinCifra } from "./causas";
import { EstadoPorCompletar, EstadoSinCifra, EstadoVacio, LeyendaDeEstados } from "./estados";
import { celdasDelSegmento, opcionesDe, segmentosDe, situacionDelSegmento, type Segmento } from "./indicador";
import { EJE_DE_BASES, TONOS_CATEGORICOS, TONOS_DE_BASES, TONOS_SECUENCIA, tonoCategorico, tonoOrdinal } from "./partes";
import { encabezadoDeGrupo, tituloDeGrupo } from "./baseDeGrupo";
import { colorDeOpcion, opcionConColor } from "./colorDeOpcion";
import { RellenoAnimado } from "./animacion/RellenoAnimado";
import { cifraConPorcentaje, TramosApilados } from "./TramosApilados";
import { TablaEquivalente } from "./Tabla";
import { gruposConCasos, textoDeGruposSinCasos } from "./gruposSinCasos";
import { varianteDelBloque } from "../modelo/varianteDeBloque";
import { BrechaPorOpcion } from "./variantes/BrechaPorOpcion";

/** Desde qué porcentaje un tramo apilado escribe su cifra dentro. */
export const ANCHO_CON_CIFRA = 8;

/**
 * `calor`: las opciones en filas y los grupos en columnas, con la cifra escrita en cada celda y el color según la
 * cifra. Un gráfico comparado de una escena ("Comparar por") se dibuja con `comparado/CruceComparado.tsx`, que suma el
 * Total, la base pequeña y el mapa girado; la forma la elige `escenas/formaComparada.ts`.
 */
export type ModoDeCruce = "apiladas" | "agrupadas" | "calor";

export function modoDeCruce(bloque: Bloque): ModoDeCruce {
  const m = bloque.aspecto.modo_cruce;
  return m === "agrupadas" || m === "calor" ? m : "apiladas";
}

/**
 * Tono de una opción de la pregunta (o de una categoría del segmento): el de su lista (colores por lista, E5) o,
 * sin ella, la secuencia de datos por posición (opciones) y la categórica (segmentos).
 */
export function tonoOpcion(contexto: ContextoDeBloque, variable: string | null, codigo: string | null, i: number, k: number): { estilo: CSSProperties; claro: boolean } {
  const propio = opcionConColor(contexto, variable, codigo);
  if (propio) return { estilo: { "--tb-tono": propio.tono } as CSSProperties, claro: propio.claro };
  return { estilo: { "--tb-tono": TONOS_SECUENCIA[tonoOrdinal(i, k)] } as CSSProperties, claro: tonoOrdinal(i, k) <= 2 };
}
// Las bases de un gráfico que las compara llevan los tonos de los públicos; los demás segmentos, los de su lista.
export const tonoSegmento = (contexto: ContextoDeBloque, segmento: string | null, codigo: string, j: number): CSSProperties =>
  ({
    "--tb-tono": segmento === EJE_DE_BASES ? TONOS_DE_BASES[j % TONOS_DE_BASES.length] : (colorDeOpcion(contexto, segmento, codigo) ?? TONOS_CATEGORICOS[tonoCategorico(j)]),
  }) as CSSProperties;

function RotuloDeSegmento({ s }: { s: Segmento }) {
  return (
    <span className="tb-cruce-rot">
      <span className="tb-cruce-nombre" title={s.etiqueta || undefined}>{s.etiqueta}</span>
      {s.base !== null ? <small>{formatoCasos(s.base)}</small> : null}
    </span>
  );
}

/** Lo que cada marca del cruce necesita para el detalle y el resaltado. */
export type Interaccion = {
  variable: string | null;
  segmento: string | null;
  resaltado: Resaltado;
  puedeResaltar: boolean;
  marca: (m: MarcaDelDetalle, teclado?: boolean) => PropsDeMarca;
};

export const categoriaDe = (i: Interaccion, codigo: string | null): Resaltado =>
  i.puedeResaltar && i.variable && codigo !== null ? { variable: i.variable, codigo } : null;

/**
 * `ttb`: las no sustantivas de la pregunta cuando la escala lleva Top Two Box por grupo (un bloque que compara bases
 * pone cada base en el lugar de un grupo, `CompararBases.tsx`); sin él, no hay columna.
 */
function Apiladas({ r, contexto, i: ia, ttb = null }: { r: Resultado; contexto: ContextoDeBloque; i: Interaccion; ttb?: ReadonlySet<string> | null }) {
  const opciones = opcionesDe(r);
  const k = opciones.length;
  // En una celda de filas fijas, los grupos que no caben salen enteros y el cuerpo dice "y N más" (`BarrasEnLaCelda.ts`).
  const lista = useRef<HTMLOListElement | null>(null);
  useBarrasEnLaCelda(lista, contexto.modo !== "lamina");
  return (
    <ol ref={lista} className={`tb-cruce${ttb ? " con-ttb" : ""}`} style={{ "--tb-filas": segmentosDe(r).length } as CSSProperties} data-qa-geometry-group="cruce-segmentos" data-qa-geometry-contract="intrinsic">
      {segmentosDe(r).map((s) => {
        const celdas = celdasDelSegmento(r, s.codigo);
        const sit = situacionDelSegmento(celdas);
        return (
          <li key={s.codigo} className={`tb-cruce-fila${atenuada(ia.resaltado, ia.segmento, s.codigo) ? " is-atenuado" : ""}`}>
            <RotuloDeSegmento s={s} />
            {sit === "sin_casos" ? (
              <span className="tb-escala-pista is-vacia">Sin casos</span>
            ) : sit === "sin_cifra" ? (
              <span className="tb-escala-pista is-vacia">{s.base !== null && s.base < contexto.minimo.suprimir ? `Menos de ${contexto.minimo.suprimir} casos` : "Sin cifra"}</span>
            ) : sit === "conteos" ? (
              <span className="tb-escala-pista is-conteo" data-qa-geometry-group="cruce-conteos" data-qa-geometry-contract="intrinsic">
                {celdas.map((c, i) => (
                  <span key={`${c.codigo ?? "x"}-${i}`} className="tb-escala-conteo" style={tonoOpcion(contexto, ia.variable, c.codigo, i, k).estilo} title={c.etiqueta}>
                    <i aria-hidden="true" />
                    {c.estado === "base_insuficiente" ? formatoEntero(c.n) : causaCortaDeFila(c, r, contexto.minimo)}
                    <span className="tb-solo-lector">{` ${c.etiqueta}`}</span>
                  </span>
                ))}
              </span>
            ) : (
              <TramosApilados
                grupoQa="cruce-tramos"
                tramos={celdas.map((c, i) => {
                  const v = c.estado === "publicable" && c.valor !== null && c.valor > 0 ? Math.min(1, c.valor) : 0;
                  return {
                    clave: c.codigo ?? `x${i}`,
                    proporcion: v,
                    cifra: v * 100 >= ANCHO_CON_CIFRA ? cifraConPorcentaje(formatoDecimal(v * 100, 0)) : null,
                    claro: tonoOpcion(contexto, ia.variable, c.codigo, i, k).claro,
                    estilo: tonoOpcion(contexto, ia.variable, c.codigo, i, k).estilo,
                    titulo: v > 0 && c.valor !== null ? `${s.etiqueta}, ${c.etiqueta}: ${formatoPorcentaje(c.valor)}` : null,
                    marca: ia.marca({ celda: { ...c, etiqueta: `${s.etiqueta}, ${c.etiqueta}` }, resultado: r, categoria: categoriaDe(ia, c.codigo) }, false),
                    atenuado: atenuada(ia.resaltado, ia.variable, c.codigo),
                  };
                })}
              />
            )}
            {ttb ? <ValorTopTwoBoxDelGrupo celdas={r.celdas} segmento={s.codigo} noSustantivas={ttb} /> : null}
          </li>
        );
      })}
    </ol>
  );
}

function ValorTopTwoBoxDelGrupo({ celdas, segmento, noSustantivas }: { celdas: readonly Celda[]; segmento: string; noSustantivas: ReadonlySet<string> }) {
  const v = topTwoBoxDelGrupo(celdas, segmento, noSustantivas);
  return <b className="tb-escala-total is-ttb">{v === null ? "" : formatoPorcentaje(v, 0)}</b>;
}

function Agrupadas({ r, contexto, i: ia, segmentos = segmentosDe(r) }: { r: Resultado; contexto: ContextoDeBloque; i: Interaccion; segmentos?: Segmento[] }) {
  // Las opciones que no caben salen enteras, con "y N más", como las barras.
  const lista = useRef<HTMLOListElement | null>(null);
  useBarrasEnLaCelda(lista, contexto.modo !== "lamina");
  return (
    <ol ref={lista} className="tb-agrupadas" data-qa-geometry-group="cruce-opciones" data-qa-geometry-contract="intrinsic">
      {opcionesDe(r).map((o) => (
        <li key={`${o.codigo ?? "x"}-${o.etiqueta}`} className="tb-agrupada" data-ancla={o.codigo ?? undefined}>
          <span className="tb-agrupada-rot" title={o.etiqueta || undefined}>{o.etiqueta}</span>
          <span className="tb-agrupada-barras" aria-hidden="true">
            {segmentos.map((s, j) => {
              const c = r.celdas.find((x) => x.codigo === o.codigo && x.segmento_codigo === s.codigo);
              const publicable = c?.estado === "publicable" && c.valor !== null;
              return (
                <span
                  key={s.codigo}
                  className={`tb-agrupada-fila${atenuada(ia.resaltado, ia.segmento, s.codigo) || atenuada(ia.resaltado, ia.variable, o.codigo) ? " is-atenuado" : ""}`}
                  style={tonoSegmento(contexto, ia.segmento, s.codigo, j)}
                  {...(c ? ia.marca({ celda: { ...c, etiqueta: `${o.etiqueta}, ${s.etiqueta}` }, resultado: r, categoria: categoriaDe(ia, o.codigo) }, false) : {})}
                >
                  <span className="tb-agrupada-pista">
                    <RellenoAnimado proporcion={publicable ? Math.min(1, c.valor ?? 0) : 0} className="tb-agrupada-relleno" />
                  </span>
                  <small>
                    {publicable
                      ? formatoPorcentaje(c.valor)
                      : c?.estado === "base_insuficiente"
                        ? formatoCasos(c.n)
                        : c
                          ? causaCortaDeFila(c, r, contexto.minimo)
                          : ""}
                  </small>
                </span>
              );
            })}
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Opción por grupo como mapa de calor (la misma rejilla de `MapaCalor`, `.tb-calor`): una fila por opción, una columna
 * por grupo con su base, y en cada celda el porcentaje que publica el motor. La intensidad es geometría del dibujo, como
 * el largo de una barra: la cifra contra la mayor del bloque. No calcula nada.
 */
function CalorDeOpciones({ r, contexto, i: ia, segmentos = segmentosDe(r) }: { r: Resultado; contexto: ContextoDeBloque; i: Interaccion; segmentos?: Segmento[] }) {
  const maximo = Math.max(0, ...r.celdas.filter((c) => c.estado === "publicable" && c.valor !== null).map((c) => c.valor ?? 0));
  return (
    <div className="tb-calor tb-calor-opciones" style={{ "--tb-cols": segmentos.length } as CSSProperties} aria-hidden="true" data-qa-geometry-group="cruce-calor" data-qa-geometry-contract="intrinsic">
      {/* La esquina de la rejilla está vacía a propósito: es suyo ese vacío. */}
      <span className="tb-calor-esquina" data-qa-geometry-capacity="owned" />
      {segmentos.map((s) => (
        <span key={s.codigo} className={`tb-calor-col${atenuada(ia.resaltado, ia.segmento, s.codigo) ? " is-atenuado" : ""}`} title={tituloDeGrupo(s)}>
          {s.etiqueta}
          {s.base !== null ? <small className="tb-calor-base">{formatoCasos(s.base)}</small> : null}
        </span>
      ))}
      {opcionesDe(r).map((o) => (
        <div key={`${o.codigo ?? "x"}-${o.etiqueta}`} className="tb-calor-fila" data-ancla={o.codigo ?? undefined}>
          <span className="tb-calor-rot" title={o.etiqueta || undefined}>
            {o.etiqueta}
          </span>
          {segmentos.map((s) => {
            const c = r.celdas.find((x) => x.codigo === o.codigo && x.segmento_codigo === s.codigo);
            const publicable = c?.estado === "publicable" && c.valor !== null;
            if (!c || !publicable) {
              return (
                <span key={s.codigo} className="tb-calor-celda is-vacia">
                  {c ? <small>{c.estado === "base_insuficiente" ? formatoCasos(c.n) : causaCortaDeFila(c, r, contexto.minimo)}</small> : null}
                </span>
              );
            }
            const pct = Math.round(12 + (maximo > 0 ? Math.min(1, (c.valor ?? 0) / maximo) : 0) * 88);
            const atenuado = atenuada(ia.resaltado, ia.variable, o.codigo) || atenuada(ia.resaltado, ia.segmento, s.codigo);
            return (
              <span
                key={s.codigo}
                className={`tb-calor-celda${pct > 55 ? " is-oscura" : ""}${atenuado ? " is-atenuado" : ""}`}
                style={{ "--tb-calor": `${pct}%` } as CSSProperties}
                {...ia.marca({ celda: { ...c, etiqueta: `${o.etiqueta}, ${s.etiqueta}` }, resultado: r, categoria: categoriaDe(ia, o.codigo) }, false)}
              >
                {formatoPorcentaje(c.valor)}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Las cifras del cruce en una tabla para el lector de pantalla. */
function equivalente(r: Resultado, contexto: ContextoDeBloque) {
  const segmentos = segmentosDe(r);
  const filas = opcionesDe(r).map((o) => [
    o.etiqueta,
    ...segmentos.map((s) => {
      const c = r.celdas.find((x) => x.codigo === o.codigo && x.segmento_codigo === s.codigo);
      if (!c) return "";
      if (c.estado === "publicable" && c.valor !== null) return formatoPorcentaje(c.valor);
      if (c.estado === "base_insuficiente") return formatoCasos(c.n);
      return causaCortaDeFila(c, r, contexto.minimo);
    }),
  ]);
  return { columnas: ["Opción", ...segmentos.map(encabezadoDeGrupo)], filas };
}

/**
 * `pie`: la base al pie cuando no es una sola (un bloque que compara bases dice los casos de cada una).
 * `topTwoBox`: las no sustantivas de la escala si cada grupo lleva su Top Two Box (bloque que compara bases).
 */
export function Cruce({ bloque, carga, contexto, resaltado, alResaltar, pie: piePropio, topTwoBox = null }: BloqueProps & { pie?: string | null; topTwoBox?: ReadonlySet<string> | null }) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  // La brecha por opción (`modelo/varianteDeBloque.ts`) lleva la leyenda y los grupos de las barras agrupadas.
  const brecha = varianteDelBloque(bloque) === "brecha";
  // Una pregunta de opción múltiple no suma 100 % por grupo: sus barras van agrupadas aunque el bloque pida apiladas.
  const pedido = modoDeCruce(bloque);
  const modo = brecha || (pedido === "apiladas" && r?.proporciones_suman_uno === false) ? "agrupadas" : pedido;
  const variableDelCruce = bloque.consulta?.cruce ?? "";
  const preguntaDelCruce = contexto.rotulos[variableDelCruce] ?? contexto.rotulosDeFiltros?.[variableDelCruce] ?? "la pregunta de los grupos";
  const pie = piePropio !== undefined ? piePropio : r ? pieDelCruce(r, preguntaDelCruce) : null;
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar);
  const ia: Interaccion = { variable: bloque.consulta?.variables[0] ?? null, segmento: bloque.consulta?.cruce ?? null, resaltado, puedeResaltar: !!alResaltar, marca };
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} datos={r} pie={pie} avisos={r?.avisos} flotante={detalle}>
      {segunCarga(
        carga,
        (res) => {
          // Sin segmento la consulta no se pide (`faltaEnLaConsulta`): el bloque dice lo que falta antes que la carga.
          if (faltaEnLaConsulta(bloque) === "segmento") return <EstadoPorCompletar titulo="Sin segmento" instruccion="La pregunta que parte las respuestas se elige en el panel." modo={contexto.modo} />;
          if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          if (situacionDelResultado(res) === "sin_cifra" && res.base === null) {
            return <EstadoSinCifra titulo={tituloSinCifra(res)} causa={causaDelResultado(res, contexto.minimo)} />;
          }
          const opciones = opcionesDe(res);
          const eq = equivalente(res, contexto);
          // Barras agrupadas o mapa de calor: los grupos sin casos no se dibujan fila por fila.
          const grupos = modo === "apiladas" ? { con: segmentosDe(res), sin: [] } : gruposConCasos(res);
          const sinCasos = textoDeGruposSinCasos(grupos);
          return (
            <>
              {modo === "apiladas" && topTwoBox ? (
                <p className="tb-escala-cab-total is-ttb">
                  <span>{nombreDeLaColumna(res.celdas.filter((c) => c.segmento_codigo === segmentosDe(res)[0]?.codigo).map((c) => ({ ...c, segmento_codigo: null })), topTwoBox)}</span>
                </p>
              ) : null}
              {modo === "apiladas" ? (
                <ul className="tb-escala-ley" aria-hidden="true">
                  {opciones.map((o, i) => (
                    <li key={`${o.codigo ?? "x"}-${i}`} style={tonoOpcion(contexto, ia.variable, o.codigo, i, opciones.length).estilo} title={o.etiqueta || undefined}>
                      <i />
                      {o.etiqueta}
                    </li>
                  ))}
                </ul>
              ) : modo === "calor" && !sinCasos ? null : (
                <ul className="tb-escala-ley" aria-hidden="true">
                  {(modo === "calor" || (grupos.con.length < 2 && sinCasos) ? [] : grupos.con).map((s, j) => (
                    <li key={s.codigo} style={tonoSegmento(contexto, ia.segmento, s.codigo, j)} title={tituloDeGrupo(s)}>
                      <i />
                      {s.etiqueta}
                      {/* La base de cada grupo, siempre que el resultado la traiga (el motor la publica en `denominador`). */}
                      {s.base !== null ? <small className="tb-escala-ley-base">{formatoCasos(s.base)}</small> : null}
                    </li>
                  ))}
                  {/* Un grupo sin casos se nombra una vez aquí, sin barras (`gruposSinCasos.ts`). */}
                  {sinCasos ? <li className="tb-escala-ley-sin">{sinCasos}</li> : null}
                </ul>
              )}
              {brecha ? (
                <BrechaPorOpcion r={res} contexto={contexto} i={ia} segmentos={grupos.con} tono={(codigo, j) => tonoSegmento(contexto, ia.segmento, codigo, j)} categoria={(codigo) => categoriaDe(ia, codigo)} />
              ) : modo === "apiladas" ? <Apiladas r={res} contexto={contexto} i={ia} ttb={topTwoBox} /> : modo === "calor" ? <CalorDeOpciones r={res} contexto={contexto} i={ia} segmentos={grupos.con} /> : <Agrupadas r={res} contexto={contexto} i={ia} segmentos={grupos.con} />}
              <TablaEquivalente titulo="Cifras del cruce" columnas={eq.columnas} filas={eq.filas} />
              <LeyendaDeEstados texto={leyendaDeFilasSinCifra(res, contexto.minimo)} />
            </>
          );
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}
