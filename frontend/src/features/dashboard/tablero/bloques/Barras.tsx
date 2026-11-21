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
 * Etapa E3, todo sobre cifras ya publicadas (`modelo/formatoBloque.ts`):
 * - agrupaciones de R (`grupos.ts`): "Otros" en lugar de las opciones que
 *   reúne y los extremos como filas de resumen debajo;
 * - orden, primeras opciones y etiquetas de valor del formato;
 * - color por valor y línea de referencia (`marcas/LineaReferencia`);
 * - con `comparar_total` y un filtro, la marca del total del estudio en cada
 *   pista (`marcas/MarcaTotal`) y la diferencia que escribió R.
 *
 * Una fila sin cifra conserva su lugar con la causa dentro de la pista.
 */

import type { BloqueProps, ContextoDeBloque, Resaltado } from "../modelo/contratoVista";
import { codigoElegido } from "../modelo/corteDeBloque";
import { anchoDeDibujo, formatoCasos, formatoConteoYPorcentaje, formatoDiferencia, formatoPorcentaje } from "../modelo/formato";
import { leerFormato, ordenarCeldas, tonoCondicional, type FormatoDeBloque } from "../modelo/formatoBloque";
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
import { esGrupo, filasConGrupos } from "./grupos";
import { LineaReferencia } from "./marcas/LineaReferencia";
import { comparaConTotal, MarcaTotal } from "./marcas/MarcaTotal";

const sinCifra = (c: Celda) => c.estado === "suprimida" || c.estado === "error";

/**
 * Filas que se dibujan, en orden. Las opciones (con "Otros" en lugar de las que
 * reúne) se ordenan y recortan según el formato; el ranking ordena siempre de
 * mayor a menor lo publicado y deja fuera lo que no tiene cifra ni casos.
 */
export function filasDeBarras(bloque: Bloque, r: Resultado, situacion: Situacion, formato: FormatoDeBloque = leerFormato(bloque.aspecto)): Celda[] {
  const { opciones } = filasConGrupos(r);
  const conteos = situacion === "conteos";
  if (bloque.tipo === "ranking") {
    const primeras = formato.primeras ?? enteroDelAspecto(bloque.aspecto, "primeras", 5, 1, 50);
    return ordenarCeldas(
      opciones.filter((c) => !sinCifra(c) && (c.n ?? 0) > 0),
      "mayor",
      conteos,
    ).slice(0, primeras);
  }
  const ordenadas = ordenarCeldas(opciones, formato.orden, conteos);
  return formato.primeras === null ? ordenadas : ordenadas.slice(0, formato.primeras);
}

/** Texto del valor de una fila según las etiquetas del formato. */
export function textoDelValor(celda: Celda, conteo: boolean, formato: FormatoDeBloque): string {
  if (sinCifra(celda) || formato.etiquetas === "ninguna") return "";
  if (conteo || celda.valor === null || celda.n === 0) return formatoCasos(celda.n);
  if (formato.etiquetas === "casos") return formatoCasos(celda.n);
  if (formato.etiquetas === "ambos") return formatoConteoYPorcentaje(celda.n, celda.valor, formato.decimales);
  return formatoPorcentaje(celda.valor, formato.decimales);
}

type FilaProps = {
  celda: Celda;
  puesto: number | null;
  situacion: Situacion;
  maximo: number;
  r: Resultado;
  contexto: ContextoDeBloque;
  formato: FormatoDeBloque;
  comparar: boolean;
  elegido: string | null;
  variable: string | null;
  resaltado: Resaltado;
  alResaltar?: (r: Resaltado) => void;
};

function Fila({ celda, puesto, situacion, maximo, r, contexto, formato, comparar, elegido, variable, resaltado, alResaltar }: FilaProps) {
  const vacia = sinCifra(celda);
  const conteo = situacion === "conteos" && !vacia;
  const clases = ["tb-barra"];
  if (vacia) clases.push("is-sin-cifra");
  if (esGrupo(celda)) clases.push("is-grupo");
  if (elegido !== null) clases.push(celda.codigo === elegido ? "is-fijado" : "is-atenuado");
  if (resaltado && variable && resaltado.variable === variable && resaltado.codigo === celda.codigo) clases.push("is-resaltado");
  const puedeResaltar = alResaltar && variable && celda.codigo !== null;
  const tono = !vacia && !conteo ? tonoCondicional(celda.valor, formato.condicional) : null;
  const conMarca = comparar && !vacia && !conteo && celda.valor_total !== null;
  const dif = conMarca && celda.diferencia !== null ? formatoDiferencia(celda.diferencia, "proporcion", formato.decimales) : "";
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
          <>
            <span className="tb-barra-relleno" data-tono={tono ?? undefined} style={{ width: `${anchoDeDibujo(celda.valor, maximo).toFixed(2)}%` }} />
            {conMarca ? <MarcaTotal izquierda={anchoDeDibujo(celda.valor_total, maximo)} /> : null}
            {formato.referencia && situacion === "publicable" ? <LineaReferencia izquierda={anchoDeDibujo(formato.referencia.valor, maximo)} /> : null}
          </>
        )}
      </span>
      <span className={`tb-barra-valor${conteo || celda.n === 0 ? " is-conteo" : ""}`}>
        {textoDelValor(celda, conteo, formato)}
        {dif ? <small className="tb-barra-dif">{dif}</small> : null}
      </span>
    </li>
  );
}

/** Notas del pie que nacen del formato y de la comparación con el total. */
export function notasDeBarras(r: Resultado, formato: FormatoDeBloque, comparar: boolean, filas: readonly Celda[]): string[] {
  const notas: string[] = [];
  if (formato.referencia) notas.push(`La línea marca ${formato.referencia.rotulo || "la referencia"}: ${formatoPorcentaje(formato.referencia.valor, formato.decimales)}`);
  if (comparar) {
    notas.push("La marca en cada barra es el total del estudio; la diferencia, en puntos");
    if (filas.some((c) => c.estado === "publicable" && c.valor_total === null)) notas.push("Sin marca donde el total del estudio no se publica");
  }
  const ocultas = filasConGrupos(r).opciones.length - filas.length;
  if (formato.primeras !== null && ocultas > 0) notas.push(`Se muestran las primeras ${filas.length}; quedan ${ocultas} fuera`);
  return notas;
}

export function Barras({ bloque, carga, contexto, resaltado, alResaltar }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const situacion = situacionDelResultado(r);
  const aviso = r && situacion === "conteos" ? avisoDeConteos(r) : null;
  const formato = leerFormato(bloque.aspecto);
  const comparar = !!r && comparaConTotal(!!bloque.consulta?.comparar_total, r.corte);
  const filasPie = r && situacion !== "sin_cifra" ? filasDeBarras(bloque, r, situacion, formato) : [];
  const pie = carga.estado === "listo" && r ? [textoDeBase(r), ...notasDeBarras(r, formato, comparar && situacion === "publicable", filasPie)].filter(Boolean).join(". ") : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} aviso={aviso} pie={pie} avisos={r?.avisos}>
      {segunCarga(
        carga,
        (res) => {
          if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          if (situacion === "sin_cifra") return <EstadoSinCifra titulo={tituloSinCifra(res)} causa={causaDelResultado(res, contexto.minimo)} />;
          const filas = filasDeBarras(bloque, res, situacion, formato);
          if (!filas.length) return <EstadoVacio titulo="Sin opciones con casos" />;
          const resumen = bloque.tipo === "ranking" ? [] : filasConGrupos(res).resumen;
          const publicadas = [...res.celdas, ...res.grupos].filter((c) => c.estado === "publicable");
          // La escala del dibujo incluye la referencia y los totales, para que ninguna marca quede fuera de la pista.
          const maximo = Math.max(
            0,
            ...publicadas.map((c) => c.valor ?? 0),
            ...(comparar ? publicadas.map((c) => c.valor_total ?? 0) : []),
            formato.referencia?.valor ?? 0,
          );
          const variable = bloque.consulta?.variables[0] ?? null;
          const elegido = variable ? codigoElegido(contexto.filtro, variable) : null;
          const ranking = bloque.tipo === "ranking";
          const fila = (c: Celda, i: number, puesto: number | null, max: number) => (
            <Fila
              key={`${c.codigo ?? "sin-codigo"}-${i}`}
              celda={c}
              puesto={puesto}
              situacion={situacion}
              maximo={max}
              r={res}
              contexto={contexto}
              formato={formato}
              comparar={comparar && situacion === "publicable"}
              elegido={elegido}
              variable={variable}
              resaltado={resaltado}
              alResaltar={alResaltar}
            />
          );
          return (
            <>
              <ol
                className={`tb-barras${ranking ? " is-ranking" : ""}${situacion === "conteos" ? " is-conteo" : ""}`}
                data-filas={filas.length}
                data-qa-geometry-group={`barras-${bloque.id}`}
                data-qa-geometry-contract="intrinsic"
              >
                {filas.map((c, i) => fila(c, i, ranking ? i + 1 : null, maximo))}
                {resumen.length ? <li className="tb-barras-separador" aria-hidden="true" /> : null}
                {resumen.map((g, i) => fila(g, filas.length + i, null, maximo))}
              </ol>
              <LeyendaDeEstados texto={leyendaDeFilasSinCifra(res, contexto.minimo)} />
            </>
          );
        },
        bloque,
      )}
    </BloqueMarco>
  );
}
