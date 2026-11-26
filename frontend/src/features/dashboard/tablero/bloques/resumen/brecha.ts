/**
 * Lo que dibuja Brecha entre grupos (diseño de gráficos de resumen, ficha "Brecha entre grupos"; motor
 * `dashboard_tablero_brecha.R`), armado desde lo que publica el motor:
 *
 * - Varias preguntas (un resultado con partes): una fila por pregunta con la fila del indicador de cada una (la opción
 *   o agrupación de `aspecto.codigo` o, sin ella, la primera agrupación que publicó el motor), en el orden de
 *   `brecha.orden` (de mayor a menor diferencia; el motor ya resolvió los empates).
 * - Una pregunta: una fila por opción y por agrupación, en el orden en que llegan.
 * - Grupos: los de `brecha.grupos`, en su orden, con la base que publica cada celda (`denominador`); si las preguntas
 *   traen bases distintas, el rango (como la batería comparada).
 *
 * Las cifras (`porcentajes`, de 0 a 100, y `puntos`) se escriben tal como llegan: aquí no se resta, suma, redondea ni
 * convierte ninguna. Con `brecha_no_calculada` (otro número de grupos), el bloque pasa a su alternativa con su causa.
 *
 * Archivo puro: lo prueba `brecha.test.ts`.
 */

import { CAPACIDAD_DE_RESUMENES } from "../../modelo/capacidadDeTipos";
import { ESPACIO_PORCENTAJE, formatoDecimal } from "../../modelo/formato";
import type { Bloque, BrechaDelResultado, CalculoDeBrecha, Consulta, EstadoDeBrecha, FilaDeBrecha, MinimoCasos, Resultado, TipoBloque } from "../../modelo/tipos";
import { ID_OTROS } from "../grupos";
import { queSeCompara } from "../indicador";

export const AVISO_BRECHA_NO_CALCULADA = "brecha_no_calculada";

/**
 * Título de partida de la brecha (D5): "<indicador> por <grupo>" ("De acuerdo por área"); con una sola pregunta, la
 * pregunta por el grupo. `null` si falta uno de los dos: el bloque se llama "Brecha entre grupos".
 */
export function tituloDeLaBrecha(indicador: string | null, grupo: string | null): string | null {
  const i = indicador?.trim();
  const g = grupo?.trim();
  if (!i || !g) return null;
  return `${i} por ${g.charAt(0).toLocaleLowerCase("es")}${g.slice(1)}`;
}

export type GrupoDeLaBrecha = {
  codigo: string;
  etiqueta: string;
  /** Casos del grupo (`denominador` de sus celdas); con bases distintas entre preguntas, la menor y la mayor. */
  base: number | null;
  baseHasta: number | null;
  /** Base menor que el mínimo del tablero: va con trama. */
  chica: boolean;
};

export type FilaDeLaBrecha = {
  clave: string;
  /** La pregunta (con varias) o la opción (con una). */
  etiqueta: string;
  porcentajes: (number | null)[];
  puntos: number | null;
  /** La raya del total, de 0 a 100, como la publica el motor; `null` si no la publica. */
  total: number | null;
  estado: EstadoDeBrecha;
};

export type BrechaParaDibujar =
  | {
      tipo: "dibujo";
      grupos: GrupoDeLaBrecha[];
      filas: FilaDeLaBrecha[];
      calculo: CalculoDeBrecha | null;
      sentido: string;
      /** El nombre de lo que se compara en cada pregunta ("De acuerdo"), o `null` con una sola pregunta. */
      indicador: string | null;
      /** Bases de las preguntas, para el pie. */
      bases: number[];
    }
  /** El motor no calculó la diferencia: el bloque pasa a `alternativa` y dice `causa`. */
  | { tipo: "no_calculada"; causa: string; grupos: number; alternativa: TipoBloque; codigo: string | null }
  /** El resultado no trae brecha (un paquete anterior al motor): se dice, no se inventa. */
  | { tipo: "sin_brecha" }
  /**
   * Varias preguntas sin agrupación ni opción elegida (`aspecto.codigo`): no hay fila que comparar en cada pregunta. Se
   * dice en el bloque, no se dibujan filas vacías ni se elige una opción por quien arma el tablero.
   */
  | { tipo: "sin_indicador" };

const mismaFila = (a: { tipo: string; codigo: string | null; etiqueta: string }, b: { tipo: string; codigo: string | null; etiqueta: string }): boolean =>
  a.tipo === b.tipo && (a.codigo !== null ? a.codigo === b.codigo : b.codigo === null && a.etiqueta === b.etiqueta);

/** ¿El motor avisó que no calculó la diferencia, arriba o en alguna parte? */
export function brechaNoCalculada(r: Resultado): boolean {
  return [r, ...r.partes.map((p) => p.resultado)].some((x) => x.avisos.some((a) => a.codigo === AVISO_BRECHA_NO_CALCULADA));
}

/** Los grupos de la brecha: los de arriba o, con partes, los de la primera parte que los trae. */
export function gruposDeLaBrecha(r: Resultado): BrechaDelResultado["grupos"] {
  if (r.brecha?.grupos.length) return r.brecha.grupos;
  return r.partes.find((p) => p.resultado.brecha?.grupos.length)?.resultado.brecha?.grupos ?? [];
}

/** Cuántos grupos tiene la brecha, para la tabla de capacidad. */
export const cantidadDeGruposDeBrecha = (r: Resultado): number => gruposDeLaBrecha(r).length;

/** Bases de un grupo en un conjunto de resultados: la menor y la mayor de sus `denominador` publicados. */
function basesDelGrupo(resultados: readonly Resultado[], codigo: string): { base: number | null; baseHasta: number | null } {
  const bases = resultados.flatMap((x) => [...x.celdas, ...x.grupos]).flatMap((c) => (c.segmento_codigo === codigo && c.denominador !== null ? [c.denominador] : []));
  if (!bases.length) return { base: null, baseHasta: null };
  const min = Math.min(...bases);
  const max = Math.max(...bases);
  return { base: min, baseHasta: max !== min ? max : null };
}

/** La fila del indicador en una batería: la de `aspecto.codigo` o la primera agrupación del motor que no es "Otros". */
function filaDelIndicador(bloque: Bloque, r: Resultado): { tipo: "opcion" | "agrupacion"; codigo: string | null; etiqueta: string } | null {
  const que = queSeCompara(bloque);
  const todas = r.partes.flatMap((p) => p.resultado.brecha?.filas ?? []);
  if (que?.tipo === "codigo") {
    const f = todas.find((x) => x.codigo === que.codigo);
    return f ? { tipo: f.tipo, codigo: f.codigo, etiqueta: f.etiqueta } : null;
  }
  const orden = r.brecha?.orden ?? [];
  const agrupacion = orden.find((o) => o.tipo === "agrupacion" && o.codigo !== ID_OTROS) ?? todas.find((f) => f.tipo === "agrupacion" && f.codigo !== ID_OTROS);
  return agrupacion ? { tipo: agrupacion.tipo, codigo: agrupacion.codigo, etiqueta: agrupacion.etiqueta } : null;
}

const comoFila = (clave: string, etiqueta: string, f: FilaDeBrecha | undefined, grupos: number): FilaDeLaBrecha =>
  f
    ? { clave, etiqueta, porcentajes: f.porcentajes, puntos: f.puntos, total: f.total, estado: f.estado }
    : { clave, etiqueta, porcentajes: Array.from({ length: grupos }, () => null), puntos: null, total: null, estado: "suprimida" };

/**
 * Arma lo que se dibuja. `nombre`: el nombre de una pregunta por su clave (rótulo del documento o enunciado), el mismo
 * que usan los demás bloques de varias preguntas.
 */
export function armarBrecha(bloque: Bloque, r: Resultado, minimo: Pick<MinimoCasos, "insuficiente">, nombre: (clave: string) => string): BrechaParaDibujar {
  const conPartes = r.partes.length > 0;
  const grupos = gruposDeLaBrecha(r);
  if (brechaNoCalculada(r)) {
    const tope = CAPACIDAD_DE_RESUMENES.brecha.topes.grupos;
    // Sin diferencia no hay filas de la brecha: el indicador de la alternativa es el elegido o la primera agrupación
    // que el motor sumó (como la batería comparada).
    const indicador = conPartes ? filaDelIndicador(bloque, r) : null;
    const agrupada = r.partes.flatMap((p) => p.resultado.grupos).find((g) => g.codigo !== null && g.codigo !== ID_OTROS);
    return {
      tipo: "no_calculada",
      causa: tope?.causa ?? "",
      grupos: grupos.length,
      alternativa: conPartes ? (CAPACIDAD_DE_RESUMENES.brecha.siExcede ?? "mapa_calor") : "cruce",
      codigo: indicador?.codigo ?? agrupada?.codigo ?? null,
    };
  }
  if (!r.brecha && !r.partes.some((p) => p.resultado.brecha)) return { tipo: "sin_brecha" };
  const resultados = conPartes ? r.partes.map((p) => p.resultado) : [r];
  const conBase = grupos.map((g) => {
    const b = basesDelGrupo(resultados, g.codigo);
    return { ...g, ...b, chica: b.base !== null && b.base > 0 && b.base < minimo.insuficiente };
  });
  const primera = r.partes.find((p) => p.resultado.brecha)?.resultado.brecha ?? r.brecha;
  const bases = resultados.flatMap((x) => (x.base !== null ? [x.base] : []));
  if (!conPartes) {
    const filas = (r.brecha?.filas ?? []).map((f, i) => comoFila(`${f.tipo}:${f.codigo ?? `#${i}`}`, f.etiqueta || "Sin rótulo", f, grupos.length));
    return { tipo: "dibujo", grupos: conBase, filas, calculo: primera?.calculo ?? null, sentido: primera?.sentido ?? "", indicador: null, bases };
  }
  const indicador = filaDelIndicador(bloque, r);
  if (!indicador) return { tipo: "sin_indicador" };
  const orden = indicador ? r.brecha?.orden.find((o) => mismaFila(o, indicador)) : undefined;
  // Sin orden del motor (una parte sin la fila), el de la consulta.
  const claves = orden ? [...orden.claves, ...r.partes.map((p) => p.clave).filter((k) => !orden.claves.includes(k))] : r.partes.map((p) => p.clave);
  const filas = claves.flatMap((clave) => {
    const parte = r.partes.find((p) => p.clave === clave);
    if (!parte) return [];
    const f = indicador ? parte.resultado.brecha?.filas.find((x) => mismaFila(x, indicador)) : undefined;
    return [comoFila(clave, nombre(clave), f, grupos.length)];
  });
  return { tipo: "dibujo", grupos: conBase, filas, calculo: primera?.calculo ?? null, sentido: primera?.sentido ?? "", indicador: indicador?.etiqueta ?? null, bases };
}

/** Un porcentaje de la brecha (de 0 a 100, ya redondeado por el motor), escrito: 42.8 da "42.8 %". */
export function textoDePorcentaje(v: number | null): string | null {
  return v === null ? null : `${formatoDecimal(v, 1)}${ESPACIO_PORCENTAJE}%`;
}

/**
 * La diferencia en puntos tal como la publica el motor. Con dos grupos lleva su signo ("+16.5", "−11.4"); con tres o
 * cuatro es el mayor menos el menor, sin signo. Cero va sin signo.
 */
export function textoDePuntos(v: number | null, calculo: CalculoDeBrecha | null): string | null {
  if (v === null) return null;
  const cifra = formatoDecimal(Math.abs(v), 1);
  if (calculo === "mayor_menos_menor") return cifra;
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${cifra}`;
}

/**
 * Lo que dice la columna de la diferencia bajo su nombre: con dos grupos, el sentido del motor ("Mujer menos Hombre");
 * con tres o cuatro, "Mayor menos menor".
 */
export function sentidoCorto(calculo: CalculoDeBrecha | null, sentido: string): string {
  return calculo === "mayor_menos_menor" ? "Mayor menos menor" : sentido;
}

/** ¿Alguna fila trae la raya del total? */
export const conTotal = (filas: readonly FilaDeLaBrecha[]): boolean => filas.some((f) => f.total !== null);

/** Por qué una fila no tiene diferencia (o, con grupo chico, por qué va con trama), en una frase corta. */
export function causaDeFila(estado: EstadoDeBrecha, minimo: Pick<MinimoCasos, "suprimir" | "insuficiente">): string {
  switch (estado) {
    case "base_pequena_grupo":
      return `Sin diferencia: un grupo tiene menos de ${minimo.suprimir} casos.`;
    case "grupo_chico":
      return `Un grupo tiene menos de ${minimo.insuficiente} casos.`;
    case "suprimida":
      return `Sin diferencia: un grupo tiene menos de ${minimo.suprimir} casos o su cifra no se publica.`;
    case "base_insuficiente":
      return `Sin diferencia: un grupo tiene menos de ${minimo.insuficiente} casos.`;
    case "sin_casos":
      return "Sin diferencia: un grupo no tiene casos con este filtro.";
    case "error":
      return "Sin diferencia: la fila llega con un estado que esta versión de la app no conoce.";
    default:
      return "";
  }
}

/** La consulta sin `brecha`, para dibujar la alternativa con las mismas cifras de cada grupo. */
export function consultaSinBrecha(q: Consulta): Consulta {
  const { brecha: _sinUso, ...resto } = q;
  void _sinUso;
  return resto;
}
