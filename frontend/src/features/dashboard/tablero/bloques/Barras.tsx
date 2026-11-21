/**
 * Barras, Múltiple y Ranking (prototipo aprobado, `bloques.js`, `barras`).
 *
 * Tres situaciones, según lo que R publicó:
 * - publicable: cada opción con su porcentaje; el largo de la barra es el
 *   porcentaje respecto del mayor del bloque;
 * - conteos (base de 5 a 29): una hilera de puntos, un punto por caso, y el
 *   número de casos. Nunca un largo calculado como conteo sobre base ni una
 *   pista que represente la base (ADR 0151 §7);
 * - sin cifra: el bloque entero lo dice con su causa.
 *
 * Una fila sin cifra conserva su lugar con la causa dentro de la pista. El
 * orden es el que da R (cuestionario o Cruces); el ranking ordena de mayor a
 * menor lo ya publicado y deja fuera lo que no tiene cifra ni casos.
 */

import type { CSSProperties } from "react";
import type { BloqueProps, ContextoDeBloque, Resaltado } from "../modelo/contratoVista";
import { codigoElegido } from "../modelo/corteDeBloque";
import { anchoDeDibujo, formatoCasos, formatoPorcentaje } from "../modelo/formato";
import type { Bloque, Celda, Resultado } from "../modelo/tipos";
import { BloqueMarco, enteroDelAspecto, segunCarga } from "./BloqueMarco";
import {
  avisoDeConteos,
  causaCortaDeFila,
  causaDelResultado,
  leyendaDeFilasSinCifra,
  situacionDelResultado,
  textoDeBase,
  tituloSinCifra,
  type Situacion,
} from "./causas";
import { EstadoSinCifra, EstadoVacio, HileraDePuntos, LeyendaDeEstados } from "./estados";

const sinCifra = (c: Celda) => c.estado === "suprimida" || c.estado === "error";

/** Filas que se dibujan, en orden. El ranking ordena lo publicado y recorta a las primeras. */
export function filasDeBarras(bloque: Bloque, r: Resultado, situacion: Situacion): Celda[] {
  if (bloque.tipo !== "ranking") return r.celdas;
  const primeras = enteroDelAspecto(bloque.aspecto, "primeras", 5, 1, 50);
  const medida = (c: Celda) => (situacion === "publicable" ? (c.valor ?? -1) : (c.n ?? -1));
  return r.celdas
    .filter((c) => !sinCifra(c) && (c.n ?? 0) > 0)
    .map((c, i) => ({ c, i }))
    .sort((a, b) => medida(b.c) - medida(a.c) || a.i - b.i)
    .slice(0, primeras)
    .map(({ c }) => c);
}

type FilaProps = {
  celda: Celda;
  puesto: number | null;
  situacion: Situacion;
  maximo: number;
  r: Resultado;
  contexto: ContextoDeBloque;
  elegido: string | null;
  variable: string | null;
  resaltado: Resaltado;
  alResaltar?: (r: Resaltado) => void;
};

function Fila({ celda, puesto, situacion, maximo, r, contexto, elegido, variable, resaltado, alResaltar }: FilaProps) {
  const vacia = sinCifra(celda);
  const conteo = situacion === "conteos" && !vacia;
  const clases = ["tb-barra"];
  if (vacia) clases.push("is-sin-cifra");
  if (elegido !== null) clases.push(celda.codigo === elegido ? "is-fijado" : "is-atenuado");
  if (resaltado && variable && resaltado.variable === variable && resaltado.codigo === celda.codigo) clases.push("is-resaltado");
  const puedeResaltar = alResaltar && variable && celda.codigo !== null;
  let valor = "";
  if (!vacia) valor = conteo || celda.valor === null || celda.n === 0 ? formatoCasos(celda.n) : formatoPorcentaje(celda.valor);
  return (
    <li
      className={clases.join(" ")}
      onPointerEnter={puedeResaltar ? () => alResaltar({ variable, codigo: celda.codigo ?? "" }) : undefined}
      onPointerLeave={puedeResaltar ? () => alResaltar(null) : undefined}
    >
      {puesto !== null ? <span className="tb-rank">{puesto}</span> : null}
      <span className="tb-barra-rot">{celda.etiqueta || "Sin rótulo"}</span>
      <span className={`tb-barra-pista${conteo ? " is-conteo" : ""}${vacia ? " con-causa" : ""}`}>
        {vacia ? (
          <span className="tb-barra-causa">{causaCortaDeFila(celda, r, contexto.minimo)}</span>
        ) : conteo ? (
          <HileraDePuntos n={celda.n ?? 0} />
        ) : (
          <span className="tb-barra-relleno" style={{ width: `${anchoDeDibujo(celda.valor, maximo).toFixed(2)}%` }} />
        )}
      </span>
      <span className={`tb-barra-valor${conteo || celda.n === 0 ? " is-conteo" : ""}`}>{valor}</span>
    </li>
  );
}

export function Barras({ bloque, carga, contexto, resaltado, alResaltar }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const situacion = situacionDelResultado(r);
  const aviso = r && situacion === "conteos" ? avisoDeConteos(r) : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} aviso={aviso} pie={carga.estado === "listo" ? textoDeBase(r) : null}>
      {segunCarga(carga, (res) => {
        if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
        if (situacion === "sin_cifra") return <EstadoSinCifra titulo={tituloSinCifra(res)} causa={causaDelResultado(res, contexto.minimo)} />;
        const filas = filasDeBarras(bloque, res, situacion);
        if (!filas.length) return <EstadoVacio titulo="Sin opciones con casos" />;
        const maximo = Math.max(0, ...res.celdas.map((c) => (c.estado === "publicable" ? (c.valor ?? 0) : 0)));
        const variable = bloque.consulta?.variables[0] ?? null;
        const elegido = variable ? codigoElegido(contexto.filtro, variable) : null;
        const ranking = bloque.tipo === "ranking";
        return (
          <>
            <ol className={`tb-barras${ranking ? " is-ranking" : ""}${situacion === "conteos" ? " is-conteo" : ""}`} data-filas={filas.length}
              style={{ "--tb-filas": filas.length } as CSSProperties}
              data-qa-geometry-group={`barras-${bloque.id}`}
              data-qa-geometry-contract="intrinsic"
            >
              {filas.map((c, i) => (
                <Fila
                  key={`${c.codigo ?? "sin-codigo"}-${i}`}
                  celda={c}
                  puesto={ranking ? i + 1 : null}
                  situacion={situacion}
                  maximo={maximo}
                  r={res}
                  contexto={contexto}
                  elegido={elegido}
                  variable={variable}
                  resaltado={resaltado}
                  alResaltar={alResaltar}
                />
              ))}
            </ol>
            <LeyendaDeEstados texto={leyendaDeFilasSinCifra(res, contexto.minimo)} />
          </>
        );
      })}
    </BloqueMarco>
  );
}
