/**
 * La cifra con que parte un bloque que compara preguntas (Radar, Líneas, Mapa de calor) cuando el analista todavía no
 * eligió ninguna. Nada de dibujo vacío por defecto:
 *
 * - En una escala confirmada en Datos, la suma favorable: las dos opciones más altas (Top Two Box, la misma regla que la
 *   columna de la Escala, `topTwoBox.ts`). Si el documento declara el extremo `favorable` (Datos > Agrupaciones), el
 *   motor ya lo publica entre los grupos; si no, se suma aquí lo que R publicó por opción, sin calcular nada nuevo.
 *   Se suman los porcentajes enteros que se rotulan, como en la Escala y en el PPT: 34.5 % y 34.5 % dan 70 %.
 * - En otra pregunta, la primera opción de la lista (sin las no sustantivas).
 *
 * El bloque lo dice en su pie. Elegir otra cifra en el panel (`aspecto.codigo`) manda siempre. Con `aspecto.codigo =
 * "favorable"` y sin el extremo declarado, la suma también se arma aquí.
 *
 * Puro: lo prueba `cifraDePartida.test.ts`.
 */

import type { ContextoDeBloque } from "../modelo/contratoVista";
import type { Bloque, Celda, ParteDeResultado, Resultado } from "../modelo/tipos";
import { queSeCompara, type QueSeCompara } from "./indicador";
import { dosMasAltas, porcentajeEntero } from "./topTwoBox";

export const CODIGO_FAVORABLE = "favorable";

/** Con qué parte el bloque: `null` si la cifra la eligió el analista. */
export type Partida = "favorable" | "primera" | null;

export type CifraDePartida = { que: QueSeCompara; partes: ParteDeResultado[]; partida: Partida };

/** Largo hasta el que el nombre de la suma junta las dos etiquetas (como los extremos de Datos). */
const LARGO_DEL_NOMBRE = 60;

const minusculaInicial = (s: string) => (s ? s.charAt(0).toLocaleLowerCase("es") + s.slice(1) : s);

/** "De acuerdo o totalmente de acuerdo"; con etiquetas largas, "Las dos opciones más altas". */
function nombreDeLaSuma(dos: readonly Celda[]): string {
  const largo = `${dos[0].etiqueta} o ${minusculaInicial(dos[1].etiqueta)}`;
  return largo.length <= LARGO_DEL_NOMBRE ? largo : "Las dos opciones más altas";
}

/** La celda de la suma favorable de un segmento, o `null` si la escala no tiene dos opciones altas. */
function sumaFavorable(celdas: readonly Celda[], segmento: string | null, noSustantivas: ReadonlySet<string>): Celda | null {
  const delSegmento = celdas.filter((c) => c.segmento_codigo === segmento).map((c) => ({ ...c, segmento_codigo: null }));
  const dos = dosMasAltas(delSegmento, noSustantivas);
  if (dos.length < 2) return null;
  const molde = celdas.find((c) => c.segmento_codigo === segmento) ?? dos[0];
  const publicables = dos.every((c) => c.estado === "publicable");
  const conValor = publicables && dos.every((c) => c.valor !== null);
  // Si alguna de las dos no se publica, la suma tampoco: hereda el estado de la primera que no se publica.
  const estado = publicables ? "publicable" : (dos.find((c) => c.estado !== "publicable")?.estado ?? "suprimida");
  return {
    codigo: CODIGO_FAVORABLE,
    etiqueta: nombreDeLaSuma(dos),
    segmento_codigo: segmento,
    segmento_etiqueta: molde.segmento_etiqueta,
    valor: conValor ? dos.reduce((s, c) => s + porcentajeEntero(c.valor ?? 0), 0) / 100 : null,
    n: publicables && dos.every((c) => c.n !== null) ? dos.reduce((s, c) => s + (c.n ?? 0), 0) : null,
    denominador: publicables ? (dos[0].denominador ?? dos[1].denominador) : null,
    estado,
    estado_crudo: null,
    valor_total: null,
    diferencia: null,
    codigos: dos.map((c) => c.codigo).filter((c): c is string => c !== null),
    suma_de_enteros: true,
  };
}

/** El resultado con la suma favorable entre sus grupos, uno por segmento; tal cual si el motor ya la trae. */
function conSumaFavorable(r: Resultado, noSustantivas: ReadonlySet<string>): Resultado {
  if (r.grupos.some((g) => g.codigo === CODIGO_FAVORABLE)) return r;
  const segmentos = [...new Set(r.celdas.map((c) => c.segmento_codigo))];
  const sumas = segmentos.map((s) => sumaFavorable(r.celdas, s, noSustantivas)).filter((c): c is Celda => c !== null);
  if (!sumas.length) return r;
  const total = r.total ? conSumaFavorable(r.total, noSustantivas) : null;
  return { ...r, grupos: [...r.grupos, ...sumas], total };
}

const traeFavorable = (r: Resultado) => r.grupos.some((g) => g.codigo === CODIGO_FAVORABLE);

type ContextoDePartida = Pick<ContextoDeBloque, "listas">;

/** La primera opción de la pregunta: la de la lista, sin las no sustantivas, o la primera celda con código. */
function primeraOpcion(partes: readonly ParteDeResultado[], contexto: ContextoDePartida): string | null {
  for (const p of partes) {
    const lista = contexto.listas?.[p.clave];
    const fuera = new Set(lista?.noSustantivas ?? []);
    const publicadas = new Set(p.resultado.celdas.map((c) => c.codigo));
    const deLista = (lista?.opciones ?? []).find((c) => !fuera.has(c) && publicadas.has(c));
    if (deLista) return deLista;
    const celda = p.resultado.celdas.find((c) => c.codigo !== null && !fuera.has(c.codigo));
    if (celda?.codigo) return celda.codigo;
  }
  return null;
}

/** Qué compara el bloque y con qué partes lo dibuja. */
export function cifraDePartida(bloque: Bloque, partes: readonly ParteDeResultado[], contexto: ContextoDePartida): CifraDePartida {
  const elegida = queSeCompara(bloque);
  const escala = (clave: string) => contexto.listas?.[clave];
  const sumar = (ps: readonly ParteDeResultado[]) =>
    ps.map((p) => ({ ...p, resultado: conSumaFavorable(p.resultado, new Set(escala(p.clave)?.noSustantivas ?? [])) }));
  if (elegida) {
    // Elegida "favorable" sin el extremo declarado: la suma se arma igual que de partida.
    if (elegida.tipo === "codigo" && elegida.codigo === CODIGO_FAVORABLE) return { que: elegida, partes: sumar(partes), partida: null };
    return { que: elegida, partes: [...partes], partida: null };
  }
  if (!partes.length) return { que: null, partes: [], partida: null };
  if (partes.every((p) => escala(p.clave)?.escala)) {
    const sumadas = sumar(partes);
    if (sumadas.some((p) => traeFavorable(p.resultado))) return { que: { tipo: "codigo", codigo: CODIGO_FAVORABLE }, partes: sumadas, partida: "favorable" };
  }
  const primera = primeraOpcion(partes, contexto);
  return primera ? { que: { tipo: "codigo", codigo: primera }, partes: [...partes], partida: "primera" } : { que: null, partes: [...partes], partida: null };
}

/**
 * Lo que dice el pie sobre la cifra: el nombre de lo que se compara y, si el bloque partió solo, de dónde sale.
 * "Top Two Box (de acuerdo o totalmente de acuerdo), en porcentaje"; "Primera opción de la lista: Mañana, en
 * porcentaje". `nombre` es el de `nombreDelIndicador`.
 */
export function pieDeLaCifra(nombre: string, que: QueSeCompara, partida: Partida): string {
  if (!nombre || !que) return "";
  if (que.tipo === "promedio") return nombre;
  if (partida === "favorable") return `Top Two Box (${minusculaInicial(nombre)}), en porcentaje`;
  if (partida === "primera") return `Primera opción de la lista: ${nombre}, en porcentaje`;
  return `${nombre}, en porcentaje`;
}
