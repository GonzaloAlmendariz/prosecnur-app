/**
 * Escala: una barra apilada al 100 % por pregunta, con las opciones en el
 * orden de la lista (prototipo aprobado, `bloques.js`, `escala`).
 *
 * Una fila por parte del resultado (`partes.ts`); con una sola pregunta, una
 * sola fila sin rótulo, porque el título ya la nombra. Por fila:
 * - publicable: un tramo por opción con su porcentaje de R; el ancho del tramo
 *   es ese porcentaje. Una opción sin cifra no ocupa tramo y la leyenda lo dice;
 * - conteos (base de 5 a 29): el número de casos de cada opción, sin tramos
 *   proporcionales (ADR 0151 §7);
 * - sin cifra: la causa dentro de la pista.
 *
 * Los colores son la secuencia de datos, del claro al oscuro en el orden de
 * la lista, hasta que existan los colores por lista (etapa E5). No calcula
 * nada: escribe lo que R publicó con `modelo/formato.ts`.
 */

import { useRef, type CSSProperties } from "react";
import { enunciadoComun, partesQueDistinguen } from "../modelo/rotulos";
import { useBarrasEnLaCelda } from "./BarrasEnLaCelda";
import type { BloqueProps, ContextoDeBloque, Resaltado } from "../modelo/contratoVista";
import { atenuada, useDetalleDelBloque, type MarcaDelDetalle, type PropsDeMarca } from "./detalleDelBloque";
import { formatoCasos, formatoDecimal, formatoEntero, formatoPorcentaje } from "../modelo/formato";
import type { Bloque, Celda, ParteDeResultado, Resultado } from "../modelo/tipos";
import { BloqueMarco, etiquetaDeCategoria, rotuloCortoDe, segunCarga } from "./BloqueMarco";
import { causaCortaDeFila, causaDelResultado, situacionDelResultado, tituloSinCifra } from "./causas";
import { EstadoSinCifra, EstadoVacio, LeyendaDeEstados } from "./estados";
import { ID_OTROS } from "./grupos";
import { cifraConPorcentaje, TramosApilados } from "./TramosApilados";
import { opcionConColor } from "./colorDeOpcion";
import { noSustantivasDe } from "./opcionesResiduales";
import { conTopTwoBox, nombreDeLaColumna, opcionesDeCeldas, topTwoBox } from "./topTwoBox";
import { notaSinSuFiltro, TONOS_SECUENCIA, baseDePartes, conOtraLista, nombreDePregunta, partesDe, sinSuFiltro, tonoOrdinal } from "./partes";

/**
 * Desde este porcentaje la cifra va dentro del tramo sin medir; uno más angosto la lleva solo si la pista medida dice
 * que cabe (Q13: el tramo del final quedaba sin cifra en un bloque ancho donde cabía).
 */
const ANCHO_CON_CIFRA = 7;

/** Opciones de la leyenda: las de la primera parte con celdas, en su orden. */
export function opcionesDeLaEscala(partes: readonly ParteDeResultado[]): { codigo: string | null; etiqueta: string }[] {
  const conCeldas = partes.find((p) => p.resultado.celdas.length);
  return (conCeldas?.resultado.celdas ?? []).map((c) => ({ codigo: c.codigo, etiqueta: c.etiqueta || "Sin rótulo" }));
}

function estiloDeTono(i: number, k: number): CSSProperties {
  return { "--tb-tono": TONOS_SECUENCIA[tonoOrdinal(i, k)] } as CSSProperties;
}

const claro = (i: number, k: number) => tonoOrdinal(i, k) <= 2;

/** Tono de la opción: el de su lista (colores por lista) o, sin ella, el escalón de la secuencia por su posición. */
function tonoDe(contexto: ContextoDeBloque, variable: string, codigo: string | null, i: number, k: number): { estilo: CSSProperties; claro: boolean } {
  const propio = opcionConColor(contexto, variable, codigo);
  return propio ? { estilo: { "--tb-tono": propio.tono } as CSSProperties, claro: propio.claro } : { estilo: estiloDeTono(i, k), claro: claro(i, k) };
}

type FilaProps = {
  nombre: string | null;
  /** Lo que distingue a la fila cuando el título del bloque ya dice el comienzo que comparten todas; el nombre entero queda en `title`. */
  corto?: string | null;
  r: Resultado;
  contexto: ContextoDeBloque;
  opciones: number;
  columna: string | null;
  /** Con la columna Top Two Box (sin columna de resumen de R). */
  conTtb: boolean;
  bloque: Bloque;
  clave: string;
  resaltado: Resaltado;
  puedeResaltar: boolean;
  marca: (m: MarcaDelDetalle, teclado?: boolean) => PropsDeMarca;
};

/** Valor de la columna de resumen (un extremo de R) en una fila: su porcentaje, sus casos o la causa corta. */
function ValorDeResumen({ r, codigo, contexto }: { r: Resultado; codigo: string; contexto: ContextoDeBloque }) {
  const g = r.grupos.find((x) => x.codigo === codigo);
  if (!g) return <span className="tb-escala-total" />;
  if (g.estado === "publicable" && g.valor !== null) return <b className="tb-escala-total">{formatoPorcentaje(g.valor, 0)}</b>;
  if (g.estado === "base_insuficiente" && g.n !== null) return <span className="tb-escala-total is-conteo">{formatoCasos(g.n)}</span>;
  return (
    <span className="tb-escala-total is-sin" title={causaCortaDeFila(g, r, contexto.minimo)}>
      {causaCortaDeFila(g, r, contexto.minimo)}
    </span>
  );
}

/** Top Two Box de la fila, en negrita; vacío si una de las dos opciones no tiene cifra. Se redondea como los tramos. */
function ValorTopTwoBox({ r, contexto, clave }: { r: Resultado; contexto: ContextoDeBloque; clave: string }) {
  const v = topTwoBox(r.celdas, noSustantivasDe(contexto, clave));
  return <b className="tb-escala-total is-ttb">{v === null ? "" : formatoPorcentaje(v, 0)}</b>;
}

function FilaDeEscala({ nombre, corto, r, contexto, opciones: deLaLeyenda, columna, conTtb, bloque, clave, resaltado, puedeResaltar, marca }: FilaProps) {
  // Cada fila reparte los tonos entre sus propias opciones: con la misma lista coincide con la leyenda.
  const opciones = r.celdas.length || deLaLeyenda;
  const situacion = situacionDelResultado(r);
  const pista = () => {
    if (situacion === "sin_cifra" || situacion === "vacio") {
      return <span className="tb-escala-pista is-vacia">{causaDelResultado(r, contexto.minimo)}</span>;
    }
    if (situacion === "conteos") {
      return (
        <span className="tb-escala-pista is-conteo" data-qa-geometry-group="escala-conteos" data-qa-geometry-contract="intrinsic">
          {r.celdas.map((c, i) => (
            <span key={`${c.codigo ?? "x"}-${i}`} className="tb-escala-conteo" style={tonoDe(contexto, clave, c.codigo, i, opciones).estilo} title={c.etiqueta}>
              <i aria-hidden="true" />
              {c.estado === "base_insuficiente" ? formatoEntero(c.n) : causaCortaDeFila(c, r, contexto.minimo)}
              <span className="tb-solo-lector">{` ${c.etiqueta}`}</span>
            </span>
          ))}
        </span>
      );
    }
    // Los tramos miden lo que vale cada opción: anchos distintos a propósito (C1, contrato intrínseco).
    return (
      <TramosApilados
          grupoQa="escala-tramos"
          etiqueta={textoAccesible(nombre, r)}
          tramos={r.celdas.map((c, i) => {
            const v = c.estado === "publicable" && c.valor !== null && c.valor > 0 ? Math.min(1, c.valor) : 0;
            return {
              clave: c.codigo ?? `x${i}`,
              proporcion: v,
              cifra: v > 0 ? cifraConPorcentaje(formatoDecimal(v * 100, 0)) : null,
              siCabe: v * 100 < ANCHO_CON_CIFRA,
              claro: tonoDe(contexto, clave, c.codigo, i, opciones).claro,
              estilo: tonoDe(contexto, clave, c.codigo, i, opciones).estilo,
              titulo: v > 0 && c.valor !== null ? `${c.etiqueta}: ${formatoPorcentaje(c.valor)}` : null,
              // Cada fila es una pregunta: la categoría resaltada es la opción de esta pregunta (por su nombre).
              marca: marca({ celda: c, resultado: r, categoria: puedeResaltar && c.codigo !== null ? { variable: clave, codigo: c.codigo } : null }, false),
              atenuado: atenuada(resaltado, clave, c.codigo),
            };
          })}
        />
    );
  };
  return (
    // Cada fila es una pregunta: su nombre es el código al que se anclan las anotaciones de una lámina.
    <li className={`tb-escala-fila${nombre ? "" : " sin-rot"}`} data-ancla={nombre ? clave : undefined}>
      {nombre ? (
        <span className="tb-escala-rot" title={nombre}>
          {corto || nombre}
          {sinSuFiltro(r) ? <small className="tb-escala-nota">{notaSinSuFiltro(
                r,
                clave,
                (v) => rotuloCortoDe(bloque, contexto, v),
                (v, c) => etiquetaDeCategoria(contexto, v, c),
                formatoCasos,
              )}</small> : null}
        </span>
      ) : null}
      {pista()}
      {columna ? <ValorDeResumen r={r} codigo={columna} contexto={contexto} /> : conTtb ? <ValorTopTwoBox r={r} contexto={contexto} clave={clave} /> : null}
    </li>
  );
}

function textoAccesible(nombre: string | null, r: Resultado): string {
  const partes = r.celdas
    .filter((c) => c.estado === "publicable" && c.valor !== null)
    .map((c) => `${c.etiqueta} ${formatoPorcentaje(c.valor)}`)
    .join(", ");
  return nombre ? `${nombre}: ${partes}` : partes;
}

const sinCifra = (c: Celda) => c.estado === "suprimida" || c.estado === "error";

/** Pie de la escala y leyenda de estados, a partir de las partes. */
function resumen(partes: readonly ParteDeResultado[], contexto: ContextoDeBloque) {
  const bases = partes.map((p) => p.resultado.base).filter((b): b is number => b !== null);
  const conteos = partes.filter((p) => situacionDelResultado(p.resultado) === "conteos").map((p) => p.resultado.base ?? 0);
  const conFiltro = partes.some((p) => p.resultado.corte.length > 0);
  // Las opciones sin tramo y los extremos sin cifra de la columna de resumen: todos tienen su causa al pie.
  const huecos = partes.some(
    (p) => situacionDelResultado(p.resultado) !== "sin_cifra" && [...p.resultado.celdas, ...p.resultado.grupos].some(sinCifra),
  );
  const aviso = conteos.length
    ? `${Math.min(...conteos) === Math.max(...conteos) ? formatoCasos(conteos[0]) : `De ${formatoEntero(Math.min(...conteos))} a ${formatoCasos(Math.max(...conteos))}`}: se muestran conteos, sin porcentajes`
    : null;
  const leyenda = huecos
    ? conFiltro
      ? `Opciones sin cifra: menos de ${contexto.minimo.suprimir} casos o permitirían deducir una que los tiene.`
      : `Opciones sin cifra: menos de ${contexto.minimo.suprimir} casos.`
    : null;
  return { pie: baseDePartes(bases, formatoCasos, formatoEntero), aviso, leyenda };
}

/** Cuerpo de la escala con el resultado listo. */
type Interaccion = { resaltado: Resaltado; puedeResaltar: boolean; marca: FilaProps["marca"] };

function CuerpoDeEscala({ bloque, r, contexto, interaccion }: { bloque: Bloque; r: Resultado; contexto: ContextoDeBloque; interaccion: Interaccion }) {
  // En una celda de filas fijas, las preguntas que no caben salen enteras y el cuerpo dice "y N más" (`BarrasEnLaCelda.ts`).
  const lista = useRef<HTMLOListElement | null>(null);
  useBarrasEnLaCelda(lista, contexto.modo !== "lamina");
  const lectura = partesDe(bloque, r);
  if (lectura.estado === "sin_partes") {
    return <EstadoVacio titulo="Todavía no se calcula" detalle="Esta versión no calcula varias preguntas en un bloque." />;
  }
  const { partes } = lectura;
  if (partes.every((p) => situacionDelResultado(p.resultado) === "sin_cifra")) {
    const primera = partes[0].resultado;
    return <EstadoSinCifra titulo={tituloSinCifra(primera)} causa={causaDelResultado(primera, contexto.minimo)} />;
  }
  // Preguntas con listas distintas: una leyenda común mentiría; cada tramo dice su opción al pasar el puntero.
  const otraLista = conOtraLista(r);
  const opciones = opcionesDeLaEscala(partes);
  // La leyenda es la de la primera pregunta con celdas (`opcionesDeLaEscala`): sus colores, los de su lista.
  const primeraConCeldas = partes.find((p) => p.resultado.celdas.length)?.clave ?? partes[0]?.clave ?? "";
  const sola = partes.length === 1;
  const nombres = partes.map((p) => nombreDePregunta(bloque, p, contexto.rotulos));
  // Si el título del bloque ya dice el comienzo que comparten las preguntas ("La formación desarrolla la competencia"),
  // cada fila dice solo lo que la distingue, como el radar; el enunciado entero queda al pasar el puntero.
  const cortos = sola ? null : filasSinElComienzo(typeof bloque.aspecto.titulo === "string" ? bloque.aspecto.titulo : "", partes.map((p, i) => ({ clave: p.clave, enunciado: nombres[i] })));
  const { leyenda: leyendaDeHuecos } = resumen(partes, contexto);
  const leyenda = [otraLista ? "Las preguntas no comparten opciones: cada fila usa las suyas." : null, leyendaDeHuecos]
    .filter(Boolean)
    .join(" ");
  // Columna de resumen: el primer extremo que R calculó para estas preguntas (por ejemplo, "De acuerdo"), por su id.
  const extremo = partes.flatMap((p) => p.resultado.grupos.filter((g) => g.codigo !== ID_OTROS))[0] ?? null;
  // Sin columna de resumen de R, el Top Two Box (`topTwoBox.ts`); se apaga en un bloque angosto (CSS, `con-ttb`).
  const celdasDeLaPrimera = partes.find((p) => p.resultado.celdas.length)?.resultado.celdas ?? [];
  const ttb = !extremo && conTopTwoBox(bloque, opcionesDeCeldas(celdasDeLaPrimera, noSustantivasDe(contexto, primeraConCeldas)));
  return (
    <>
      <ul className="tb-escala-ley" aria-label="Opciones" hidden={otraLista}>
        {opciones.map((o, i) => (
          <li key={`${o.codigo ?? "x"}-${i}`} style={tonoDe(contexto, primeraConCeldas, o.codigo, i, opciones.length).estilo} title={o.etiqueta || undefined}>
            <i aria-hidden="true" />
            {o.etiqueta}
          </li>
        ))}
      </ul>
      {extremo ? (
        <p className="tb-escala-cab-total">
          <span>{extremo.etiqueta}</span>
        </p>
      ) : ttb ? (
        <p className="tb-escala-cab-total is-ttb">
          <span>{nombreDeLaColumna(celdasDeLaPrimera, noSustantivasDe(contexto, primeraConCeldas))}</span>
        </p>
      ) : null}
      <ol ref={lista} className={`tb-escala${extremo ? " con-total" : ttb ? " con-total con-ttb" : ""}`} style={{ "--tb-filas": partes.length } as CSSProperties} data-qa-geometry-group={`escala-${bloque.id}`} data-qa-geometry-contract="intrinsic">
        {partes.map((p, i) => (
          <FilaDeEscala
            key={p.clave}
            nombre={sola ? null : nombres[i]}
            corto={sola ? null : cortos?.get(p.clave) ?? null}
            r={p.resultado}
            contexto={contexto}
            opciones={opciones.length}
            columna={extremo?.codigo ?? null}
            conTtb={ttb}
            bloque={bloque}
            clave={p.clave}
            {...interaccion}
          />
        ))}
      </ol>
      <LeyendaDeEstados texto={leyenda || null} />
    </>
  );
}

export function Escala({ bloque, carga, contexto, resaltado, alResaltar }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar);
  const interaccion: Interaccion = { resaltado, puedeResaltar: !!alResaltar, marca };
  const lectura = r ? partesDe(bloque, r) : null;
  const datos = lectura?.estado === "partes" ? resumen(lectura.partes, contexto) : null;
  return (
    <BloqueMarco
      bloque={bloque}
      contexto={contexto}
      datos={r}
      aviso={datos?.aviso ?? null}
      pie={datos?.pie ?? null}
      avisos={r ? [...r.avisos, ...r.partes.flatMap((p) => p.resultado.avisos)] : []}
      flotante={detalle}
    >
      {segunCarga(carga, (res) =>
        res ? <CuerpoDeEscala bloque={bloque} r={res} contexto={contexto} interaccion={interaccion} /> : <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene preguntas elegidas." />,
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}

const normal = (t: string): string => t.toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Lo que distingue a cada fila cuando el título del bloque ya dice el comienzo común. */
export function filasSinElComienzo(titulo: string, entradas: readonly { clave: string; enunciado: string }[]): Map<string, string> | null {
  const comun = enunciadoComun(entradas.map((e) => e.enunciado));
  if (!comun) return null;
  // Sin título propio no: el de partida puede ser el nombre de la sección, que no dice el comienzo.
  if (!titulo.trim() || !normal(titulo).includes(normal(comun))) return null;
  return partesQueDistinguen(entradas, 8);
}
