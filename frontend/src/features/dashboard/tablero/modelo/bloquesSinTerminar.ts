/**
 * Bloques sin terminar de un tablero: los que el lector vería con un estado por completar ("Sin pregunta", "Sin cifra
 * elegida", "Sin segmento") en lugar de sus cifras. Se decide con el documento, sin pedir nada al motor, con las
 * mismas condiciones con que cada bloque dibuja ese estado (`bloques/*.tsx`, `EstadoPorCompletar`).
 *
 * La revisión antes de publicar y Publicación, Paquete los listan como aviso: no impiden publicar.
 *
 * Puro: sin React.
 */

import { CATALOGO, resumenDe } from "./catalogo";
import type { Bloque, Pagina, Tablero, TipoBloque } from "./tipos";

/** `pagina` es el nombre que se lee en el aviso; `paginaId`, la página a la que lleva "Ver el primero". */
export type BloqueSinTerminar = { id: string; titulo: string; pagina: string; paginaId: string; falta: string };

/** Tipos que comparan por un segmento o un eje (`consulta.cruce`). */
const CON_SEGMENTO: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["cruce", "mapa_calor", "dispersion", "lineas"]);
/**
 * Tipos que necesitan saber qué cifra comparan: una opción, una agrupación o el promedio. Radar, Líneas y Mapa de
 * calor no: sin elegir parten de la suma favorable o de la primera opción (`bloques/cifraDePartida.ts`).
 */
const CON_CIFRA_ELEGIDA: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["dispersion", "mapa_resultado"]);

const texto = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);

function cifraElegida(bloque: Bloque): boolean {
  if (bloque.consulta?.medida === "promedio") return true;
  // Los gráficos de resumen eligen su cifra sin `aspecto.codigo`: la línea por nivel por sus series (sin ninguna, la
  // primera agrupación del motor) y la brecha por su indicador o, sin él, la primera agrupación (`brecha.ts`).
  const resumen = resumenDe(bloque);
  if (resumen === "lineas_nivel" || resumen === "brecha") return true;
  const c = bloque.aspecto.codigo;
  return texto(c) !== null || (typeof c === "number" && Number.isFinite(c));
}

/** Qué le falta al bloque, con el nombre que el propio bloque muestra; `null` si está completo. */
export function loQueFalta(bloque: Bloque): string | null {
  const c = bloque.consulta;
  if (bloque.tipo === "texto") return texto(bloque.aspecto.texto) ? null : "Sin texto";
  if (bloque.tipo === "imagen") return texto(bloque.aspecto.imagen) ? null : "Sin imagen";
  if (bloque.tipo === "corte") return texto(bloque.aspecto.variable) ? null : "Sin filtro";
  if (!CATALOGO[bloque.tipo].conConsulta) return null;
  if (bloque.tipo === "fila_cifras") return c && c.items.length ? null : "Sin cifras";
  // Un bloque que compara bases (un panorama de varios públicos) lleva sus preguntas en cada base, no en `variables`.
  const comparaBases = (c?.comparar_bases?.length ?? 0) > 0;
  if (!c || (c.variables.length === 0 && c.items.length === 0 && c.medida !== "conteo" && !comparaBases)) return "Sin pregunta";
  if (CON_SEGMENTO.has(bloque.tipo) && !c.cruce) return bloque.tipo === "lineas" ? "Sin eje" : "Sin segmento";
  if (CON_CIFRA_ELEGIDA.has(bloque.tipo) && !cifraElegida(bloque)) return "Sin cifra elegida";
  return null;
}

/** Lo que dice la lista de un bloque que el motor no puede calcular con lo declarado (`errores_por_bloque`). */
export const FALTA_SIN_CALCULAR = "No se calcula";

/**
 * La lista con los bloques que el motor no pudo calcular (`errores`, por id, de un pedido con `errores_por_bloque`):
 * el lector los vería con la causa en lugar de sus cifras. Un bloque que ya falta por el documento no se repite; un id
 * que el tablero ya no tiene se ignora. Van en el orden de las páginas, después de los que falta armar.
 */
export function conBloquesSinCalcular(
  lista: readonly BloqueSinTerminar[],
  tablero: Tablero,
  errores: Readonly<Record<string, unknown>>,
  titulo: (bloque: Bloque, pagina: Pagina) => string,
): BloqueSinTerminar[] {
  const ya = new Set(lista.map((b) => b.id));
  const extra = tablero.paginas.flatMap((pagina) =>
    pagina.bloques.flatMap((b) => (b.id in errores && !ya.has(b.id) ? [{ id: b.id, titulo: titulo(b, pagina), pagina: pagina.nombre, paginaId: pagina.id, falta: FALTA_SIN_CALCULAR }] : [])),
  );
  return extra.length ? [...lista, ...extra] : [...lista];
}

/** Título acortado entre palabras, para una lista: "Las personas refugiadas suelen huir…". */
export function tituloBreve(titulo: string, tope = 44): string {
  const t = titulo.trim();
  if (t.length <= tope) return t;
  const palabras = t.split(/\s+/);
  let salida = "";
  for (const p of palabras) {
    if (salida && `${salida} ${p}`.length > tope) break;
    salida = salida ? `${salida} ${p}` : p;
  }
  return `${salida.replace(/[\s,;:.(¿¡-]+$/, "")}…`;
}

/** Los bloques sin terminar, en el orden de las páginas. `titulo` nombra cada bloque como lo ve el analista. */
export function bloquesSinTerminar(tablero: Tablero, titulo: (bloque: Bloque, pagina: Pagina) => string): BloqueSinTerminar[] {
  return tablero.paginas.flatMap((pagina) =>
    pagina.bloques.flatMap((b) => {
      const falta = loQueFalta(b);
      return falta ? [{ id: b.id, titulo: titulo(b, pagina), pagina: pagina.nombre, paginaId: pagina.id, falta }] : [];
    }),
  );
}

/** Cuántos se nombran en la línea del aviso; los demás se cuentan. */
const NOMBRADOS = 4;

/** "1 bloque sin terminar" y su lista: "Las personas refugiadas…, página Territorio". `null` si no hay ninguno. */
export function avisoDeSinTerminar(lista: readonly BloqueSinTerminar[]): { titulo: string; detalle: string } | null {
  if (!lista.length) return null;
  const nombres = lista.slice(0, NOMBRADOS).map((b) => `${tituloBreve(b.titulo)}, página ${b.pagina}`);
  const resto = lista.length - nombres.length;
  return {
    titulo: `${lista.length} ${lista.length === 1 ? "bloque" : "bloques"} sin terminar`,
    detalle: `${nombres.join("; ")}${resto > 0 ? ` y ${resto} más` : ""}`,
  };
}
