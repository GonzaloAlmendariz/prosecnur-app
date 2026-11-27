/**
 * "Comparar por" en la página del lector (Vista previa): el lector elige una pregunta junto a los filtros y cada gráfico
 * de la página que admite comparación pasa a su versión comparada; al quitarla, vuelve a su forma simple. La animación es
 * la partida de la sala (`escenas/usePartida.ts`), la regla de qué se compara es la de responder en vivo
 * (`escenas/pedidoComparado.ts`) y las cifras salen del motor como consulta con cruce (`modelo/consultaComparada.ts`).
 *
 * - Qué preguntas se ofrecen: los filtros que el documento declara para el lector (`cortes.variables`), con la misma regla
 *   de la sala (`preguntasParaCortar` y `daGrupos`): respuesta única y al menos dos opciones con casos. Es una lista corta y
 *   ya revisada por el analista al declararla.
 * - Qué bloques se comparan: los que se comparan por el cruce (barras, dona, escala, múltiple y promedio de una pregunta).
 *   Lo que en la sala se pide por partes (grupo por grupo, por ítem o por mapa) y lo que no se compara (cifra suelta,
 *   texto, imagen) se queda como está y la celda lo señala.
 * - El tamaño de la celda no cambia: lo comparado se dibuja en la caja que el analista declaró.
 *
 * Archivo puro: lo prueba `compararEnLaPagina.test.ts`.
 */

import { viaDeComparar } from "../modelo/consultaComparada";
import { pedidoComparado } from "../escenas/pedidoComparado";
import type { CausaSinComparar } from "../bloques/comparado/porPartes";
import type { Bloque, Filtro, Pagina, Tablero } from "../modelo/tipos";

/** Una pregunta que el lector puede elegir en "Comparar por". */
export type PreguntaDeComparar = { variable: string; rotulo: string };

/** Lo mínimo de una pregunta de la fuente para decidir si se ofrece: sus opciones con casos, si la fuente las cuenta. */
export type PreguntaDeLaFuente = { variable: string; rotulo: string; unica: boolean; conCasos?: number };

/**
 * Las preguntas que se ofrecen, en el orden de los filtros declarados: de respuesta única y con al menos dos opciones con
 * casos (si la fuente no las cuenta, se ofrece). Una pregunta que la fuente no conoce no se ofrece.
 */
export function preguntasDeComparar(tablero: Pick<Tablero, "cortes">, fuente: readonly PreguntaDeLaFuente[]): PreguntaDeComparar[] {
  const porVariable = new Map(fuente.map((p) => [p.variable, p]));
  return tablero.cortes.variables.flatMap((v) => {
    const p = porVariable.get(v);
    if (!p || !p.unica || (p.conCasos !== undefined && p.conCasos < 2)) return [];
    return [{ variable: v, rotulo: p.rotulo }];
  });
}

/** La pregunta de la dirección si se ofrece; si no (un enlace viejo, otra base), ninguna. */
export function compararAdmitido(comparar: string | null, ofrecidas: readonly PreguntaDeComparar[]): string | null {
  return comparar !== null && ofrecidas.some((p) => p.variable === comparar) ? comparar : null;
}

/** Lo que pasa con un bloque de la página al comparar. */
export type DecisionDeBloque =
  /** Se dibuja comparado: `pedido` es el bloque con la consulta partida por la pregunta de comparar. */
  | { estado: "compara"; pedido: Bloque }
  /** Se queda como está: `causa` si el bloque se compararía en otra situación (un filtro, la misma pregunta). */
  | { estado: "queda"; causa: CausaSinComparar | null };

export type PlanDeComparar = { variable: string; bloques: Readonly<Record<string, DecisionDeBloque>> };

/** ¿El bloque se compara en la página por el cruce? Solo eso se transforma; lo demás se queda. */
export const comparaEnLaPagina = (b: Pick<Bloque, "tipo" | "consulta">): boolean => viaDeComparar(b) === "cruce";

/**
 * Qué hace cada bloque de la página al comparar por `variable` con el filtro del lector: la regla de responder en vivo,
 * sin enumerar grupos (el cruce elige con sus bases, como en protección estricta).
 */
export function planDeComparar(tablero: Pick<Tablero, "proteccion" | "cortes">, pagina: Pagina, variable: string, filtro: readonly Filtro[]): PlanDeComparar {
  const bloques: Record<string, DecisionDeBloque> = {};
  for (const b of pagina.bloques) {
    if (!comparaEnLaPagina(b)) {
      bloques[b.id] = { estado: "queda", causa: null };
      continue;
    }
    const p = pedidoComparado({ tablero, pagina, bloque: b, comparar: variable, filtro, pedidos: null });
    if (p.estado === "pedido" && p.via === "cruce" && p.partes[0]?.bloque) bloques[b.id] = { estado: "compara", pedido: p.partes[0].bloque };
    else bloques[b.id] = { estado: "queda", causa: p.estado === "causa" ? p.causa : null };
  }
  return { variable, bloques };
}

/** La página que se pide al motor al comparar: solo los bloques que se comparan, con su consulta partida. `null` sin ninguno. */
export function paginaComparada(pagina: Pagina, plan: PlanDeComparar | null): Pagina | null {
  if (!plan) return null;
  const bloques = pagina.bloques.flatMap((b) => {
    const d = plan.bloques[b.id];
    return d?.estado === "compara" ? [d.pedido] : [];
  });
  return bloques.length ? { ...pagina, bloques } : null;
}

/** La señal de un bloque que se queda sin comparar: el rótulo y, si la hay, la causa para el puntero y el lector de pantalla. */
export function senalSinComparar(d: DecisionDeBloque | undefined, rotulo: (variable: string) => string, textoDeLaCausa: (c: CausaSinComparar, r: (v: string) => string) => string): { texto: string; causa: string | null } | null {
  if (!d || d.estado !== "queda") return null;
  return { texto: "Sin comparar", causa: d.causa ? textoDeLaCausa(d.causa, rotulo) : null };
}
