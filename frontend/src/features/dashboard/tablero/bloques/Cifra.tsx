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
 * Etapa E3: la celda puede ser una agrupación de R ("favorable", por su id),
 * la medida puede ser un promedio (con su base en `denominador`), y con
 * `comparar_total` y un filtro se escribe la diferencia que calculó R.
 *
 * No calcula nada: escribe `valor`, `n` y `denominador` con `modelo/formato.ts`.
 */

import type { BloqueProps, ContextoDeBloque } from "../modelo/contratoVista";
import { formatoCasos, formatoDecimal, formatoEntero, formatoPorcentaje } from "../modelo/formato";
import { leerFormato } from "../modelo/formatoBloque";
import type { Bloque, Celda, Resultado } from "../modelo/tipos";
import { BloqueMarco, codigoDelAspecto, segunCarga, tituloDelBloque } from "./BloqueMarco";
import {
  CAUSA_PROMEDIO_PROTEGIDO,
  causaDeCelda,
  causaDelResultado,
  conAviso,
  notaDeConteo,
  situacionDelResultado,
  textoDeBase,
  tituloSinCifra,
} from "./causas";
import { CifraSuelta } from "./CifraSuelta";
import { EstadoVacio } from "./estados";
import { comparaConTotal } from "./marcas/MarcaTotal";

/** Celda de un resultado por código, entre las opciones y las agrupaciones. Elegir no es calcular: sin código, la de más casos. */
export function celdaPorCodigo(r: Resultado, codigo: string | null): Celda | undefined {
  if (r.medida === "conteo" || r.medida === "media" || r.medida === "promedio") return r.celdas[0];
  if (codigo !== null) return r.celdas.find((c) => c.codigo === codigo) ?? r.grupos.find((g) => g.codigo === codigo);
  return r.celdas.filter((c) => c.n !== null).sort((a, b) => (b.n ?? 0) - (a.n ?? 0))[0];
}

/** Celda que muestra la cifra destacada (`aspecto.codigo`). */
export function celdaDeLaCifra(bloque: Bloque, r: Resultado): Celda | undefined {
  return celdaPorCodigo(r, codigoDelAspecto(bloque));
}

const comparable = (t: string) => t.trim().toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** "Promedio, de 1 a 5": la escala que entró, con los códigos que R dice que usó. */
export function rotuloDePromedio(r: Resultado): string {
  const nums = r.codigos.map(Number).filter((x) => Number.isFinite(x));
  return nums.length >= 2 ? `Promedio, de ${Math.min(...nums)} a ${Math.max(...nums)}` : "Promedio";
}

/** Rótulo bajo la cifra: la opción elegida, salvo que repita el título del bloque. */
export function rotuloDeLaCifra(celda: Celda | undefined, r: Resultado, titulo: string): string | null {
  if (r.medida === "promedio") return rotuloDePromedio(r);
  if (!celda || r.base === null || !celda.etiqueta) return null;
  return comparable(celda.etiqueta) === comparable(titulo) ? null : celda.etiqueta;
}

export type VistaDeCifra =
  | { tipo: "cifra"; texto: string; proporcion: number | null; base: string }
  | { tipo: "conteo"; n: string; de: string; base: string }
  | { tipo: "sin"; titulo: string; causa: string };

const esPromedio = (r: Resultado) => r.medida === "media" || r.medida === "promedio";

/** Qué se escribe para una celda: la cifra, su conteo (base insuficiente) o su ausencia con la causa. */
export function vistaDeCelda(celda: Celda | undefined, r: Resultado, decimales: number, contexto: ContextoDeBloque): VistaDeCifra {
  if (celda && celda.estado === "publicable" && celda.valor !== null) {
    if (r.medida === "conteo") return { tipo: "cifra", texto: formatoEntero(celda.valor), proporcion: null, base: "" };
    if (esPromedio(r)) {
      // La base de un promedio son los casos con respuesta que entran (`denominador` de la celda, contrato E3).
      const base = r.medida === "promedio" ? celda.denominador : r.base;
      return { tipo: "cifra", texto: formatoDecimal(celda.valor, decimales), proporcion: null, base: `Base: ${formatoCasos(base)} con respuesta` };
    }
    return { tipo: "cifra", texto: formatoPorcentaje(celda.valor, decimales), proporcion: celda.valor, base: textoDeBase(r) };
  }
  if (r.medida === "promedio" && conAviso(r, "promedio_con_opcion_oculta")) {
    return { tipo: "sin", titulo: tituloSinCifra(r), causa: CAUSA_PROMEDIO_PROTEGIDO };
  }
  if (celda && celda.estado === "base_insuficiente" && celda.n !== null) {
    if (esPromedio(r)) {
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

/** Decimales de la cifra: los del formato o, en un promedio sin formato propio, dos. */
export function decimalesDeLaCifra(bloque: Bloque, r: Resultado | null, medida?: string): number {
  const propio = leerFormato(bloque.aspecto);
  const declarado = bloque.aspecto.decimales !== undefined || (typeof bloque.aspecto.formato === "object" && bloque.aspecto.formato !== null && !Array.isArray(bloque.aspecto.formato) && "decimales" in bloque.aspecto.formato);
  return !declarado && (medida === "promedio" || medida === "media" || (r && esPromedio(r))) ? 2 : propio.decimales;
}

export function Cifra({ bloque, carga, contexto }: BloqueProps) {
  const formato = leerFormato(bloque.aspecto);
  const r = carga.estado === "listo" ? carga.resultado : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} avisos={r?.avisos}>
      {segunCarga(
        carga,
        (res) => {
          if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          const celda = celdaDeLaCifra(bloque, res);
          // Sin base publicada no se nombra la opción: el estado vale para la pregunta entera. Si el rótulo dice lo
          // mismo que el título ("Casos" y "Casos"), se escribe una sola vez.
          return (
            <CifraSuelta
              celda={celda}
              r={res}
              decimales={decimalesDeLaCifra(bloque, res)}
              contexto={contexto}
              rotulo={rotuloDeLaCifra(celda, res, tituloDelBloque(bloque, contexto.rotulos))}
              comparar={comparaConTotal(!!bloque.consulta?.comparar_total, res.corte)}
              formato={formato}
            />
          );
        },
        bloque,
      )}
    </BloqueMarco>
  );
}
