/**
 * Una cifra con su número, su barra fina, su rótulo, su base y, si aplica, la
 * diferencia con el total del estudio y la línea de referencia. La usan la
 * Cifra destacada y cada cifra de la Fila de cifras: las dos se dibujan igual.
 *
 * Toda cifra visible declara su base. La diferencia es la que escribió R
 * (`diferencia`); si no la trae, se dice por qué y no se dibuja.
 */

import type { ContextoDeBloque } from "../modelo/contratoVista";
import { ESPACIO_PORCENTAJE, formatoCasos, formatoDecimal, formatoDiferencia, formatoEntero, formatoPorcentaje } from "../modelo/formato";
import { tonoCondicional, type FormatoDeBloque } from "../modelo/formatoBloque";
import type { Celda, Resultado } from "../modelo/tipos";
import { vistaDeCelda } from "./Cifra";
import { GuionSinCifra } from "./estados";
import { CifraContada } from "./animacion/CifraQueCuenta";
import { useCifraConSuBase } from "./animacion/useCifraQueCuenta";
import { RellenoAnimado } from "./animacion/RellenoAnimado";
import { LineaReferencia } from "./marcas/LineaReferencia";
import { esMedidaNumerica } from "../modelo/medidaNumerica";

export type CifraSueltaProps = {
  celda: Celda | undefined;
  r: Resultado;
  decimales: number;
  contexto: ContextoDeBloque;
  rotulo: string | null;
  /** Se pidió comparar con el total y hay un filtro. */
  comparar: boolean;
  formato: FormatoDeBloque;
  /** Nota propia de la cifra (por ejemplo, que se calculó sin su propio filtro). */
  nota?: string | null;
  /** En la fila de cifras el rótulo se recorta a dos líneas y queda entero en `title`. */
  enFila?: boolean;
  /** Se pidió "la opción con más casos" (sin código): si no se puede saber, la cifra lo dice. */
  buscabaLaMayor?: boolean;
  /** La cifra no tiene opción (ya no existe, o sin fijarla no se sabe cuál): la causa, en lugar de la cifra (M8). */
  causaSinOpcion?: string | null;
  /** Unidad que escribió el analista para un conteo o un promedio ("años", "encuestas"). Un porcentaje lleva "%". */
  unidad?: string | null;
  /**
   * Sin la barrita bajo la cifra: en la celda mínima de una cifra (3 filas) el rótulo, la cifra, la barrita y la base no
   * entraban juntos y la base quedaba cortada (revisión de la guía, 2026-12-08). La cifra ya dice la proporción; con
   * una línea de referencia la barrita queda, porque ella es la que la muestra.
   */
  sinMini?: boolean;
};

/** La unidad que va al lado de la cifra: la de la medida ("%") o, si no tiene, la que escribió el analista. */
export function unidadDeLaCifra(deLaMedida: string, delAnalista: string | null | undefined): string {
  return deLaMedida || (delAnalista ?? "").trim();
}

/** " (1,283 casos)": la base del total del estudio que trajo R (`total.base`), para que el total declare su base. */
export function baseDelTotal(r: Resultado): string {
  const b = r.total?.base;
  return b !== null && b !== undefined ? ` (${formatoCasos(b)})` : "";
}

export function CifraSuelta({ celda, r, decimales, contexto, rotulo, comparar, formato, nota, enFila = false, buscabaLaMayor = false, causaSinOpcion = null, unidad = null, sinMini = false }: CifraSueltaProps) {
  const vista = vistaDeCelda(celda, r, decimales, contexto, buscabaLaMayor, causaSinOpcion);
  const unidadVisible = vista.tipo === "cifra" ? unidadDeLaCifra(vista.unidad, unidad) : "";
  const escala = r.medida === "conteo" ? "conteo" : r.medida === "promedio" || esMedidaNumerica(r.medida) ? "media" : "proporcion";
  const publicada = vista.tipo === "cifra" && celda !== undefined;
  // Un conteo con filtro siempre es menor que el del estudio: la diferencia en casos no dice nada y su parte del total sí
  // ("20.4 % del total"). Las demás medidas dicen su diferencia ("-15.0 puntos frente al total").
  const parteDelTotal = escala === "conteo" && comparar && publicada && celda.valor !== null && celda.valor_total ? `${formatoPorcentaje(celda.valor / celda.valor_total, 1)} del total` : "";
  const dif = parteDelTotal || (comparar && publicada && celda.diferencia !== null ? `${formatoDiferencia(celda.diferencia, escala, decimales)} frente al total` : "");
  const sinTotal = comparar && publicada && celda.diferencia === null;
  const tono = vista.tipo === "cifra" ? tonoCondicional(celda?.valor ?? null, formato.condicional) : null;
  const total =
    publicada && comparar && celda.valor_total !== null
      ? escala === "proporcion"
        ? formatoPorcentaje(celda.valor_total, decimales)
        : escala === "media"
          ? formatoDecimal(celda.valor_total, decimales)
          : formatoEntero(celda.valor_total)
      : null;
  const base = vista.tipo === "cifra" && vista.base
    ? [vista.base, total ? `Total del estudio: ${total}${baseDelTotal(r)}` : "", sinTotal ? "Sin comparación: el total del estudio no se publica" : ""].filter(Boolean).join(". ")
    : vista.tipo === "conteo" ? vista.base : "";
  // La cifra cuenta hacia su valor nuevo y la base cambia en el cuadro en que llega (Q13).
  const cuenta = useCifraConSuBase(vista.tipo === "cifra" ? vista.valor : null, base, contexto.movimientoReducido, vista.tipo === "cifra" ? vista.numero : undefined);
  return (
    <div className="tb-cifra" data-estado={vista.tipo} data-baja={sinMini && !enFila ? "si" : undefined} data-qa-geometry-member={enFila ? "" : undefined}>
      {vista.tipo === "cifra" ? (
        <span className="tb-cifra-linea">
          <b className="tb-cifra-num" data-tono={tono ?? undefined}>
            <CifraContada
              valor={vista.valor}
              mostrado={cuenta.mostrado}
              formato={vista.numero}
              etiqueta={(n) => `${vista.numero(n)}${unidadVisible ? `${ESPACIO_PORCENTAJE}${unidadVisible}` : ""}`}
              sinValor={vista.numero(vista.valor)}
            />
            {unidadVisible ? (
              <small className="tb-cifra-unidad" aria-hidden="true">
                {`${ESPACIO_PORCENTAJE}${unidadVisible}`}
              </small>
            ) : null}
          </b>
          {dif ? <span className="tb-cifra-dif">{dif}</span> : null}
        </span>
      ) : vista.tipo === "conteo" ? (
        <b className="tb-cifra-num is-conteo">
          {vista.n}
          <small> {vista.de}</small>
        </b>
      ) : (
        <span className="tb-cifra-num is-sin">
          <GuionSinCifra />
        </span>
      )}
      {vista.tipo === "cifra" && vista.proporcion !== null && (!sinMini || formato.referencia) ? (
        <span className="tb-cifra-mini" aria-hidden="true">
          <RellenoAnimado proporcion={vista.proporcion} tono={tono} className="tb-cifra-mini-relleno" />
          {formato.referencia ? <LineaReferencia izquierda={formato.referencia.valor * 100} /> : null}
        </span>
      ) : null}
      {rotulo ? (
        <span className="tb-cifra-rot" title={rotulo}>
          {rotulo}
        </span>
      ) : null}
      {vista.tipo === "sin" ? (
        <>
          <span className="tb-cifra-base">{vista.titulo}</span>
          <span className="tb-cifra-causa">{vista.causa}</span>
        </>
      ) : cuenta.junto ? (
        <span className="tb-cifra-base">{cuenta.junto}</span>
      ) : null}
      {publicada && formato.referencia && vista.proporcion !== null ? (
        <span className="tb-cifra-nota">{`La línea marca ${formato.referencia.rotulo || "la referencia"}: ${formatoPorcentaje(formato.referencia.valor, decimales)}`}</span>
      ) : null}
      {nota ? <span className="tb-cifra-nota">{nota}</span> : null}
    </div>
  );
}
