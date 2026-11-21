/**
 * Cifra destacada: una celda del resultado, elegida por su código
 * (`aspecto.codigo`), o el conteo o la media cuando la medida da una sola
 * (prototipo aprobado, `bloques.js`, `cifraHtml`).
 *
 * Tres estados de la celda, tal como vienen de R:
 * - publicable: la cifra, su barra fina y la base;
 * - base insuficiente: el conteo ("15 de 22 casos"), nunca el porcentaje;
 * - sin cifra: un guion, "Sin cifra con este filtro" y la causa.
 *
 * No calcula nada: escribe `valor`, `n` y `denominador` con `modelo/formato.ts`.
 */

import type { BloqueProps, ContextoDeBloque } from "../modelo/contratoVista";
import { formatoCasos, formatoDecimal, formatoEntero, formatoPorcentaje } from "../modelo/formato";
import type { Bloque, Celda, Resultado } from "../modelo/tipos";
import { BloqueMarco, codigoDelAspecto, enteroDelAspecto, segunCarga, tituloDelBloque } from "./BloqueMarco";
import { causaDeCelda, causaDelResultado, notaDeConteo, situacionDelResultado, textoDeBase, tituloSinCifra } from "./causas";
import { EstadoVacio, GuionSinCifra } from "./estados";

/** Celda de un resultado por código. Elegir no es calcular: sin código, la de más casos. */
export function celdaPorCodigo(r: Resultado, codigo: string | null): Celda | undefined {
  if (r.medida === "conteo" || r.medida === "media") return r.celdas[0];
  if (codigo !== null) return r.celdas.find((c) => c.codigo === codigo);
  return r.celdas.filter((c) => c.n !== null).sort((a, b) => (b.n ?? 0) - (a.n ?? 0))[0];
}

/** Celda que muestra la cifra destacada (`aspecto.codigo`). */
export function celdaDeLaCifra(bloque: Bloque, r: Resultado): Celda | undefined {
  return celdaPorCodigo(r, codigoDelAspecto(bloque));
}

const comparable = (t: string) => t.trim().toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Rótulo bajo la cifra: la opción elegida, salvo que repita el título del bloque. */
export function rotuloDeLaCifra(celda: Celda | undefined, r: Resultado, titulo: string): string | null {
  if (!celda || r.base === null || !celda.etiqueta) return null;
  return comparable(celda.etiqueta) === comparable(titulo) ? null : celda.etiqueta;
}

export type VistaDeCifra =
  | { tipo: "cifra"; texto: string; proporcion: number | null; base: string }
  | { tipo: "conteo"; n: string; de: string; base: string }
  | { tipo: "sin"; titulo: string; causa: string };

/** Qué se escribe para una celda: la cifra, su conteo (base insuficiente) o su ausencia con la causa. */
export function vistaDeCelda(celda: Celda | undefined, r: Resultado, decimales: number, contexto: ContextoDeBloque): VistaDeCifra {
  if (celda && celda.estado === "publicable" && celda.valor !== null) {
    if (r.medida === "conteo") return { tipo: "cifra", texto: formatoEntero(celda.valor), proporcion: null, base: "" };
    if (r.medida === "media") {
      return { tipo: "cifra", texto: formatoDecimal(celda.valor, decimales), proporcion: null, base: `Base: ${formatoCasos(r.base)} con respuesta` };
    }
    return { tipo: "cifra", texto: formatoPorcentaje(celda.valor, decimales), proporcion: celda.valor, base: textoDeBase(r) };
  }
  if (celda && celda.estado === "base_insuficiente" && celda.n !== null) {
    if (r.medida === "media") {
      return {
        tipo: "sin",
        titulo: tituloSinCifra(r),
        causa: `Hay ${formatoCasos(celda.n)} con respuesta; el promedio se publica desde ${contexto.minimo.insuficiente}.`,
      };
    }
    return { tipo: "conteo", n: formatoEntero(celda.n), de: `de ${formatoCasos(celda.denominador ?? r.base)}`, base: notaDeConteo(contexto.minimo) };
  }
  const causa = situacionDelResultado(r) === "sin_cifra" ? causaDelResultado(r, contexto.minimo) : causaDeCelda(celda, r, contexto.minimo);
  return { tipo: "sin", titulo: tituloSinCifra(r), causa };
}

function vistaDeLaCifra(bloque: Bloque, r: Resultado, contexto: ContextoDeBloque): VistaDeCifra {
  return vistaDeCelda(celdaDeLaCifra(bloque, r), r, enteroDelAspecto(bloque.aspecto, "decimales", 1, 0, 3), contexto);
}

export function Cifra({ bloque, carga, contexto }: BloqueProps) {
  return (
    <BloqueMarco bloque={bloque} contexto={contexto}>
      {segunCarga(carga, (r) => {
        if (!r) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
        const vista = vistaDeLaCifra(bloque, r, contexto);
        const celda = celdaDeLaCifra(bloque, r);
        // Sin base publicada no se nombra la opción: el estado vale para la pregunta entera. Si el rótulo dice lo
        // mismo que el título ("Casos" y "Casos"), se escribe una sola vez.
        const rotulo = rotuloDeLaCifra(celda, r, tituloDelBloque(bloque, contexto.rotulos));
        return (
          <div className="tb-cifra" data-estado={vista.tipo}>
            {vista.tipo === "cifra" ? (
              <b className="tb-cifra-num">{vista.texto}</b>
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
            {vista.tipo === "cifra" && vista.proporcion !== null ? (
              <span className="tb-cifra-mini" aria-hidden="true">
                <i style={{ width: `${Math.max(0, Math.min(100, vista.proporcion * 100))}%` }} />
              </span>
            ) : null}
            {rotulo ? <span className="tb-cifra-rot">{rotulo}</span> : null}
            {vista.tipo === "sin" ? (
              <>
                <span className="tb-cifra-base">{vista.titulo}</span>
                <span className="tb-cifra-causa">{vista.causa}</span>
              </>
            ) : vista.base ? (
              <span className="tb-cifra-base">{vista.base}</span>
            ) : null}
          </div>
        );
      })}
    </BloqueMarco>
  );
}
