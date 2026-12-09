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
 * La opción es fija (revisión metodológica del 2026-11-24, M8, `opcionDeLaCifra.ts`): la guardada o, sin ella, la
 * más frecuente del total sin el filtro del lector, siempre nombrada; nunca la que más casos tenga con el filtro.
 *
 * No calcula nada: escribe `valor`, `n` y `denominador` con `modelo/formato.ts`.
 */

import type { BloqueProps, ContextoDeBloque } from "../modelo/contratoVista";
import { formatoCasos, formatoDecimal, formatoEntero, formatoPorcentaje } from "../modelo/formato";
import { leerFormato } from "../modelo/formatoBloque";
import { enLaBase } from "../lector/publicado/nombreDeLaBase";
import type { Bloque, Celda, Resultado } from "../modelo/tipos";
import { BloqueMarco, codigoDelAspecto, segunCarga, textoDelAspecto, tituloDelBloque } from "./BloqueMarco";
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
import { conRespuestas, pesoDeCelda } from "./valorDeCelda";
import { EstadoVacio } from "./estados";
import { comparaConTotal } from "./marcas/MarcaTotal";
import { CAUSA_TOTAL_PROTEGIDO, celdaDeLaOpcion, etiquetaDeLaOpcion, nombreDeLaOpcion, opcionDeLaCifra, totalSinElFiltro, type OpcionDeLaCifra } from "./opcionDeLaCifra";
import { esMedidaNumerica } from "../modelo/medidaNumerica";

/**
 * ¿"La opción con más casos" no se puede saber? (QA E3, G1b). Elegir entre las
 * visibles podría señalar una que no es la mayor cuando:
 * - alguna opción está en conteos (base de 5 a 29) o en un estado desconocido;
 * - alguna está oculta y pudo ocultarse por proteger otra (con un filtro o en un
 *   cruce, una oculta puede tener muchos casos);
 * - la mayor visible no llega al mínimo: una oculta podría empatarla.
 * Sin filtro, una oculta tiene menos casos que el mínimo y cualquier visible
 * con el mínimo o más la supera: ahí sí se sabe.
 */
export function mayorDesconocida(r: Resultado, minimo: { suprimir: number } = { suprimir: 5 }): boolean {
  if (r.celdas.some((c) => c.estado === "base_insuficiente" || c.estado === "error")) return true;
  const ocultas = r.celdas.some((c) => c.estado === "suprimida");
  if (!ocultas) return false;
  if (r.corte.length > 0 || r.medida === "cruce") return true;
  const mayor = Math.max(0, ...r.celdas.map((c) => (c.estado === "publicable" ? (c.n ?? 0) : 0)));
  return mayor < minimo.suprimir;
}

export const CAUSA_MAYOR_DESCONOCIDA = CAUSA_TOTAL_PROTEGIDO;

/**
 * Celda de un resultado por código, entre las opciones y las agrupaciones.
 * Elegir no es calcular: sin código, la de mayor valor publicado, solo si
 * todas se publican y la mayor tiene respuestas; si no, ninguna.
 */
export function celdaPorCodigo(r: Resultado, codigo: string | null, minimo: { suprimir: number } = { suprimir: 5 }): Celda | undefined {
  if (r.medida === "conteo" || esMedidaNumerica(r.medida) || r.medida === "promedio") return r.celdas[0];
  if (codigo !== null) return r.celdas.find((c) => c.codigo === codigo) ?? r.grupos.find((g) => g.codigo === codigo);
  if (mayorDesconocida(r, minimo)) return undefined;
  // La de mayor valor publicado, el que se dibuja (`pesoDeCelda`), viajen o no los casos por opción.
  const mayor = r.celdas.filter((c) => c.estado === "publicable").sort((a, b) => pesoDeCelda(b) - pesoDeCelda(a))[0];
  return mayor && conRespuestas(mayor) ? mayor : undefined;
}

/**
 * Celda que muestra la cifra destacada: la de su opción fija (`opcionDeLaCifra`). Sin el contexto del bloque (filtro
 * de la página, listas), la regla se aplica con lo que el bloque trae.
 */
export function celdaDeLaCifra(bloque: Bloque, r: Resultado, minimo: { suprimir: number } = { suprimir: 5 }, contexto?: Pick<ContextoDeBloque, "listas" | "filtroDePagina" | "territorio">): Celda | undefined {
  const opcion = opcionDeLaCifra(bloque, r, { minimo: { suprimir: minimo.suprimir, insuficiente: 0 }, listas: contexto?.listas, filtroDePagina: contexto?.filtroDePagina ?? null, territorio: contexto?.territorio ?? null });
  return celdaDeLaOpcion(r, opcion);
}

/**
 * Rótulo bajo la cifra de una opción: su nombre ("Respuesta más frecuente en el total: X" sin opción fijada, "% que
 * mencionó X" en una múltiple); el de una opción fijada no se escribe si repite el título del bloque.
 */
export function rotuloDeLaOpcion(opcion: OpcionDeLaCifra, bloque: Bloque, r: Resultado, titulo: string, contexto: Pick<ContextoDeBloque, "filtroDePagina" | "territorio">): string | null {
  if (r.base === null && opcion.tipo === "fija") return null;
  const nombre = nombreDeLaOpcion(opcion, r, etiquetaDeLaOpcion(r, totalSinElFiltro(bloque, r, contexto) ?? r.total, opcion));
  if (!nombre) return null;
  return opcion.tipo === "fija" && comparable(nombre) === comparable(titulo) ? null : nombre;
}

/** Aviso del editor: un bloque guardado sin su opción la muestra, pero le falta fijarla. */
export const AVISO_FALTA_FIJAR = "Falta fijar la opción en el panel.";

const comparable = (t: string) => t.trim().toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** "Promedio, de 1 a 5": la escala que entró, con los códigos que R dice que usó. */
export function rotuloDePromedio(r: Resultado): string {
  const nums = r.codigos.map(Number).filter((x) => Number.isFinite(x));
  return nums.length >= 2 ? `Promedio, de ${Math.min(...nums)} a ${Math.max(...nums)}` : "Promedio";
}

/**
 * Rótulo de un conteo de casos: la unidad y a quiénes cuenta ("casos en el estudio", "casos con el filtro"). Con
 * varias bases en el tablero (`base`, que el contexto solo trae entonces), la cifra es de la base del bloque y lo
 * dice como la cabecera: "casos en la base Docentes".
 */
export function rotuloDeConteo(celda: Celda | undefined, r: Resultado, base?: ContextoDeBloque["base"]): string | null {
  if (!celda || celda.estado !== "publicable" || celda.valor === null) return null;
  const quienes = r.corte.length ? "con el filtro" : base ? enLaBase(base.rotulo) : "en el estudio";
  return `${celda.valor === 1 ? "caso" : "casos"} ${quienes}`;
}

/** Rótulo bajo la cifra: la opción elegida, salvo que repita el título del bloque. Un conteo dice a quiénes cuenta. */
export function rotuloDeLaCifra(celda: Celda | undefined, r: Resultado, titulo: string, base?: ContextoDeBloque["base"]): string | null {
  if (r.medida === "conteo") return rotuloDeConteo(celda, r, base);
  if (r.medida === "promedio") return rotuloDePromedio(r);
  if (!celda || r.base === null || !celda.etiqueta) return null;
  return comparable(celda.etiqueta) === comparable(titulo) ? null : celda.etiqueta;
}

export type VistaDeCifra =
  | {
      tipo: "cifra";
      texto: string;
      valor: number;
      /** La cifra entera, con su unidad: lo que se lee en voz alta. */
      formatear: (n: number) => string;
      /** Solo el número, sin la unidad: la unidad se escribe al lado, más chica (manual de estética, ajuste 8). */
      numero: (n: number) => string;
      /** "%" en un porcentaje; vacío en un conteo o un promedio, que llevan la unidad que escriba el analista. */
      unidad: string;
      proporcion: number | null;
      base: string;
    }
  | { tipo: "conteo"; n: string; de: string; base: string }
  | { tipo: "sin"; titulo: string; causa: string };

const esPromedio = (r: Resultado) => esMedidaNumerica(r.medida) || r.medida === "promedio";

/** Qué se escribe para una celda: la cifra, su conteo (base insuficiente) o su ausencia con la causa. */
export function vistaDeCelda(celda: Celda | undefined, r: Resultado, decimales: number, contexto: ContextoDeBloque, buscabaLaMayor = false, causaSinOpcion: string | null = null): VistaDeCifra {
  // Sin opción (ya no existe, o sin la fijada no se sabe cuál es): la causa, nunca la cifra de otra opción.
  if (causaSinOpcion !== null) return { tipo: "sin", titulo: tituloSinCifra(r), causa: causaSinOpcion };
  if (celda && celda.estado === "publicable" && celda.valor !== null) {
    const valor = celda.valor;
    if (r.medida === "conteo") {
      const entero = (n: number) => formatoEntero(Math.round(n));
      return { tipo: "cifra", texto: formatoEntero(valor), valor, formatear: entero, numero: entero, unidad: "", proporcion: null, base: "" };
    }
    if (esPromedio(r)) {
      // La base de un promedio son los casos con respuesta que entran (`denominador` de la celda, contrato E3).
      const base = r.medida === "promedio" ? celda.denominador : r.base;
      return {
        tipo: "cifra",
        texto: formatoDecimal(valor, decimales),
        valor,
        formatear: (n) => formatoDecimal(n, decimales),
        numero: (n) => formatoDecimal(n, decimales),
        unidad: "",
        proporcion: null,
        base: `Base: ${formatoCasos(base)} con respuesta`,
      };
    }
    return {
      tipo: "cifra",
      texto: formatoPorcentaje(valor, decimales),
      valor,
      formatear: (n) => formatoPorcentaje(n, decimales),
      numero: (n) => formatoDecimal(n * 100, decimales),
      unidad: "%",
      proporcion: valor,
      base: textoDeBase(r),
    };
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
  if (buscabaLaMayor && !celda && r.base !== null && mayorDesconocida(r, contexto.minimo)) {
    return { tipo: "sin", titulo: tituloSinCifra(r), causa: CAUSA_MAYOR_DESCONOCIDA };
  }
  const causa = situacionDelResultado(r) === "sin_cifra" ? causaDelResultado(r, contexto.minimo) : causaDeCelda(celda, r, contexto.minimo);
  return { tipo: "sin", titulo: tituloSinCifra(r), causa };
}

/**
 * Decimales de la cifra: los del formato del bloque o, sin formato propio, los de partida. El promedio de una escala
 * lleva dos ("3.93", como en el mapa de calor, el radar y las líneas): entre 1 y 5 un decimal no distingue. La media
 * de una pregunta numérica (edad, horas) está en sus unidades y lleva los de partida, uno ("19.4").
 */
export function decimalesDeLaCifra(bloque: Bloque, r: Resultado | null, medida?: string): number {
  const propio = leerFormato(bloque.aspecto);
  const declarado = bloque.aspecto.decimales !== undefined || (typeof bloque.aspecto.formato === "object" && bloque.aspecto.formato !== null && !Array.isArray(bloque.aspecto.formato) && "decimales" in bloque.aspecto.formato);
  const deEscala = medida === "promedio" || (medida === undefined && r?.medida === "promedio");
  return !declarado && deEscala ? 2 : propio.decimales;
}

/** Filas de la celda hasta las que la cifra va sin su barrita (`CifraSuelta`, `sinMini`): su mínimo, 3. */
export const ALTO_SIN_MINI = 3;

export function Cifra({ bloque, carga, contexto }: BloqueProps) {
  const formato = leerFormato(bloque.aspecto);
  const r = carga.estado === "listo" ? carga.resultado : null;
  const faltaFijar = contexto.modo === "editor" && codigoDelAspecto(bloque) === null && (r?.medida === "frecuencia" || r?.medida === "multiple");
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} datos={r} avisos={r?.avisos} aviso={faltaFijar ? AVISO_FALTA_FIJAR : null}>
      {segunCarga(
        carga,
        (res) => {
          if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          const opcion = opcionDeLaCifra(bloque, res, contexto);
          const celda = celdaDeLaOpcion(res, opcion);
          const titulo = tituloDelBloque(bloque, contexto.rotulos);
          // Sin base publicada no se nombra la opción fijada: el estado vale para la pregunta entera. Si el rótulo dice
          // lo mismo que el título ("Casos" y "Casos"), se escribe una sola vez.
          return (
            <CifraSuelta
              celda={celda}
              r={res}
              decimales={decimalesDeLaCifra(bloque, res)}
              contexto={contexto}
              rotulo={opcion.tipo === "medida" ? rotuloDeLaCifra(celda, res, titulo, contexto.base) : rotuloDeLaOpcion(opcion, bloque, res, titulo, contexto)}
              comparar={comparaConTotal(!!bloque.consulta?.comparar_total, res.corte)}
              formato={formato}
              causaSinOpcion={opcion.tipo === "sin_opcion" ? opcion.causa : null}
              unidad={textoDelAspecto(bloque.aspecto, "unidad")}
              sinMini={contexto.modo !== "lamina" && bloque.posicion.alto <= ALTO_SIN_MINI}
            />
          );
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}
