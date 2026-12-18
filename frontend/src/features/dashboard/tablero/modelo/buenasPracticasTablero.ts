/**
 * Buenas prácticas de un tablero (checklist `docs/qa/checklist-dashboard-buenas-practicas-2026-12-17.md`): lo que un
 * tablero bien armado cumple y la app puede comprobar con el documento, sin pedir cifras al motor.
 *
 * Cada regla sale de una práctica de tableros de datos con fuente: la guía de ArcGIS Dashboards ("Author effective
 * dashboards": lo más importante arriba a la izquierda, pocos elementos por pantalla), WCAG 2.2 (1.4.11, contraste de
 * 3 a 1 de un objeto gráfico con su fondo) y la transparencia de una encuesta (fuente, fechas y muestra a la vista).
 *
 * Nada de esto impide publicar: son sugerencias que la revisión antes de publicar y el lienzo muestran con la página o
 * el bloque al que se refieren. Lo que ya decide otra regla no se repite aquí: los bloques sin terminar
 * (`bloquesSinTerminar.ts`), la página de bloques iguales (`editor/composicion/`), los topes de cada gráfico
 * (`capacidadDeTipos.ts`) y las bases chicas (`datos/basePequena.ts`).
 *
 * Puro: sin React ni la app.
 */

import { CATALOGO } from "./catalogo";
import { colorGuardado, esColorLibre } from "./paletas";
import { leerFormato } from "./formatoBloque";
import { altoHastaElVecino } from "./alargarHastaElVecino";
import { ordenDeLectura } from "./rejilla";
import type { Bloque, Pagina, Tablero, TipoBloque } from "./tipos";

export type NivelDePractica = "aviso" | "consejo";

export const REGLAS_DE_PRACTICA = ["pagina_vacia", "densidad", "apertura", "sin_valores", "decimales", "titulo_repetido", "hueco", "sin_ficha", "filtros"] as const;
export type ReglaDePractica = (typeof REGLAS_DE_PRACTICA)[number];

export type Practica = {
  regla: ReglaDePractica;
  nivel: NivelDePractica;
  /** La frase que lee el analista: el hecho y por qué importa al lector. */
  texto: string;
  /** Página a la que lleva la sugerencia; `null` si es del tablero entero. */
  paginaId: string | null;
  /** Bloque al que lleva; `null` si es de la página o del tablero. */
  bloqueId: string | null;
};

export type ContextoDePracticas = {
  /** El título con que el lector ve el bloque (`bloques/BloqueMarco.tsx`, `tituloDelBloque`). */
  titulo: (bloque: Bloque, pagina: Pagina) => string;
};

/** Desde cuántos gráficos una página pasa a ser densa: más de 9 ya no se abarcan en una pantalla. */
export const GRAFICOS_POR_PAGINA = 9;
/** Desde cuántos gráficos una página se juzga por cómo abre. */
export const GRAFICOS_PARA_APERTURA = 3;
/** Filtros del lector a partir de los cuales el panel de filtros se vuelve una lista larga. */
export const FILTROS_DEL_LECTOR = 6;
/** Contraste mínimo de un objeto gráfico con su fondo (WCAG 2.2, 1.4.11). */
export const CONTRASTE_GRAFICO = 3;

/** Bloques que no son gráficos ni cifras: textos, imagen y controles. */
const SIN_DATOS: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["texto", "imagen", "corte", "comparar", "ficha_tecnica"]);
/** Los que abren bien una página: una cifra arriba resume antes de los gráficos. */
const DE_APERTURA: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["cifra", "fila_cifras", "hallazgo"]);
/** Tipos con barras cuyo valor solo se lee en su etiqueta (los mismos de `editor/inspector/Formato.tsx`, `CON_BARRAS`). */
const CON_ETIQUETAS: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["barras", "multiple", "ranking"]);
/** Tipos con decimales que se ven (`CON_DECIMALES` del inspector). */
const CON_DECIMALES: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["cifra", "fila_cifras", "hallazgo", "barras", "multiple", "ranking", "dona", "tabla"]);

const esGrafico = (b: Bloque) => CATALOGO[b.tipo].conConsulta && !SIN_DATOS.has(b.tipo);
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const normal = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

function paginaVacia(p: Pagina): Practica[] {
  return p.bloques.length ? [] : [{ regla: "pagina_vacia", nivel: "aviso", texto: `La página "${p.nombre}" no tiene bloques: el lector la verá vacía.`, paginaId: p.id, bloqueId: null }];
}

function densidad(p: Pagina): Practica[] {
  const n = p.bloques.filter(esGrafico).length;
  if (n <= GRAFICOS_POR_PAGINA) return [];
  return [{
    regla: "densidad",
    nivel: "consejo",
    texto: `La página "${p.nombre}" tiene ${n} gráficos: con más de ${GRAFICOS_POR_PAGINA} no se abarcan en una pantalla. Conviene repartirlos en dos páginas.`,
    paginaId: p.id,
    bloqueId: null,
  }];
}

/** La primera página con gráficos abre con una cifra: lo que el lector ve primero es lo que más pesa. */
function apertura(t: Tablero): Practica[] {
  const p = t.paginas[0];
  if (!p || p.bloques.filter(esGrafico).length < GRAFICOS_PARA_APERTURA) return [];
  const primero = ordenDeLectura(p.bloques).find((b) => !SIN_DATOS.has(b.tipo));
  if (!primero || DE_APERTURA.has(primero.tipo)) return [];
  return [{
    regla: "apertura",
    nivel: "consejo",
    texto: `La primera página no abre con cifras: una cifra destacada o una fila de cifras arriba resume el estudio antes de los gráficos.`,
    paginaId: p.id,
    bloqueId: primero.id,
  }];
}

function sinValores(p: Pagina, ctx: ContextoDePracticas): Practica[] {
  return p.bloques
    .filter((b) => CON_ETIQUETAS.has(b.tipo) && b.consulta && leerFormato(b.aspecto).etiquetas === "ninguna")
    .map((b) => ({
      regla: "sin_valores" as const,
      nivel: "aviso" as const,
      texto: `"${ctx.titulo(b, p)}" no escribe sus valores: la cifra solo se ve al pasar el puntero, y en la imagen o en la impresión no se lee.`,
      paginaId: p.id,
      bloqueId: b.id,
    }));
}

/** Porcentajes de una misma página con distintos decimales: se señala el primero que se aparta de la mayoría. */
function decimales(p: Pagina): Practica[] {
  const deProporcion = p.bloques.filter((b) => CON_DECIMALES.has(b.tipo) && (b.consulta?.medida === "frecuencia" || b.consulta?.medida === "multiple"));
  const cuantos = new Map<number, number>();
  for (const b of deProporcion) {
    const d = leerFormato(b.aspecto).decimales;
    cuantos.set(d, (cuantos.get(d) ?? 0) + 1);
  }
  if (cuantos.size < 2) return [];
  const mayoria = [...cuantos.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
  const distinto = ordenDeLectura(deProporcion).find((b) => leerFormato(b.aspecto).decimales !== mayoria);
  const lista = [...cuantos.keys()].sort((a, b) => a - b);
  return [{
    regla: "decimales",
    nivel: "consejo",
    texto: `La página "${p.nombre}" muestra porcentajes con ${lista.slice(0, -1).join(", ")} y ${lista[lista.length - 1]} decimales: con la misma cantidad en todos las cifras se comparan mejor.`,
    paginaId: p.id,
    bloqueId: distinto?.id ?? null,
  }];
}

function titulosRepetidos(p: Pagina, ctx: ContextoDePracticas): Practica[] {
  const vistos = new Map<string, Bloque>();
  const out: Practica[] = [];
  for (const b of ordenDeLectura(p.bloques.filter(esGrafico))) {
    const titulo = ctx.titulo(b, p);
    const clave = normal(titulo);
    if (!clave) continue;
    if (vistos.has(clave)) {
      out.push({
        regla: "titulo_repetido",
        nivel: "consejo",
        texto: `Dos bloques de "${p.nombre}" se titulan "${titulo}": el título tiene que decir en qué se diferencian (el grupo, el filtro o la medida).`,
        paginaId: p.id,
        bloqueId: b.id,
      });
    } else vistos.set(clave, b);
  }
  return out;
}

/** Un bloque más bajo que el vecino de su franja deja un espacio en blanco debajo (`alargarHastaElVecino.ts`). */
function huecos(p: Pagina, ctx: ContextoDePracticas): Practica[] {
  return ordenDeLectura(p.bloques).flatMap((b) => {
    const alto = altoHastaElVecino(p.bloques, b.id);
    if (alto === null) return [];
    return [{
      regla: "hueco" as const,
      nivel: "consejo" as const,
      texto: `"${ctx.titulo(b, p)}" es más bajo que el bloque de al lado y deja un espacio en blanco debajo. En Posición y tamaño se alarga a ${alto} filas.`,
      paginaId: p.id,
      bloqueId: b.id,
    }];
  });
}

function sinFicha(t: Tablero): Practica[] {
  const bloques = t.paginas.flatMap((p) => p.bloques);
  if (!bloques.some(esGrafico) || bloques.some((b) => b.tipo === "ficha_tecnica")) return [];
  return [{
    regla: "sin_ficha",
    nivel: "consejo",
    texto: "El tablero no tiene ficha técnica: el lector no ve la fuente, las fechas de campo ni la muestra de las cifras.",
    paginaId: null,
    bloqueId: null,
  }];
}

function filtros(t: Tablero): Practica[] {
  const n = t.cortes.variables.length;
  if (n <= FILTROS_DEL_LECTOR) return [];
  return [{
    regla: "filtros",
    nivel: "consejo",
    texto: `El lector tiene ${n} filtros: con más de ${FILTROS_DEL_LECTOR} la lista se vuelve larga y cuesta ver cuáles están puestos. Conviene dejar los que cambian la lectura del estudio.`,
    paginaId: null,
    bloqueId: null,
  }];
}

/**
 * Las sugerencias de un tablero, en el orden en que se leen: primero las del tablero entero y después las de cada
 * página, en el orden de las páginas. Dentro de una página, los avisos antes que los consejos.
 */
export function revisarBuenasPracticas(tablero: Tablero, ctx: ContextoDePracticas): Practica[] {
  const delTablero = [...sinFicha(tablero), ...filtros(tablero), ...apertura(tablero)];
  const porPagina = tablero.paginas.flatMap((p) => {
    const todas = [...paginaVacia(p), ...sinValores(p, ctx), ...densidad(p), ...decimales(p), ...titulosRepetidos(p, ctx), ...huecos(p, ctx)];
    return [...todas.filter((x) => x.nivel === "aviso"), ...todas.filter((x) => x.nivel === "consejo")];
  });
  return [...delTablero, ...porPagina];
}

/** "3 sugerencias", "1 sugerencia". */
export function textoDeSugerencias(n: number): string {
  return plural(n, "sugerencia", "sugerencias");
}

/** Cuántas sugerencias nombra la fila de la revisión antes de publicar; el resto se cuenta. */
export const SUGERENCIAS_NOMBRADAS = 2;

/**
 * La fila de la revisión antes de publicar: cuántas sugerencias hay, las primeras dichas enteras y el resto contado.
 * Es aviso solo si alguna lo es. `null` sin sugerencias.
 */
export function filaDeSugerencias(practicas: readonly Practica[]): { titulo: string; detalle: string; aviso: boolean } | null {
  if (!practicas.length) return null;
  const nombradas = practicas.slice(0, SUGERENCIAS_NOMBRADAS).map((p) => p.texto);
  const resto = practicas.length - nombradas.length;
  return {
    titulo: `${textoDeSugerencias(practicas.length)} de buenas prácticas`,
    detalle: `${nombradas.join(" ")}${resto > 0 ? ` Y ${resto} más en Paquete.` : ""}`,
    aviso: practicas.some((p) => p.nivel === "aviso"),
  };
}

// --- Apariencia -------------------------------------------------------------------------------------------------

/** Superficie de las tarjetas del tablero en cada tema (`--pulso-tablero-superficie`, `app/tokens-datos.css`). */
export const SUPERFICIE_DEL_TEMA = { claro: "#ffffff", oscuro: "#1c2026" } as const;

const canal = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

/** Luminancia relativa de WCAG de un `#rrggbb`. */
export function luminanciaRelativa(hex: string): number {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => canal(parseInt(h.slice(i, i + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contraste de WCAG entre dos colores, de 1 a 21. */
export function contraste(a: string, b: string): number {
  const [x, y] = [luminanciaRelativa(a), luminanciaRelativa(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

export type AvisoDeApariencia = { nivel: NivelDePractica; texto: string };

/**
 * Avisos sobre los colores y el tema del tablero, para mostrarlos junto al selector de formatos y paletas. Solo mira
 * los colores libres (los que el analista eligió fuera del catálogo de la casa): los del catálogo ya tienen su
 * equivalente en cada tema (`lector/publicado/tema.css`). Un color libre que no llega a 3 a 1 con la superficie de las
 * tarjetas casi no se distingue del fondo cuando la cifra no va escrita al lado (WCAG 2.2, 1.4.11).
 *
 * `rotulos` nombra la opción de cada lista y código (`{lista: {codigo: rótulo}}`); sin él se nombra el código.
 */
export function avisosDeApariencia(
  tablero: Pick<Tablero, "paletas" | "tema">,
  rotulos: Readonly<Record<string, Readonly<Record<string, string>>>> = {},
): AvisoDeApariencia[] {
  const modo = tablero.tema.modo === "oscuro" ? "oscuro" : "claro";
  const fondo = SUPERFICIE_DEL_TEMA[modo];
  const out: AvisoDeApariencia[] = [];
  const vistos = new Set<string>();
  for (const paletas of Object.values(tablero.paletas)) {
    for (const [lista, colores] of Object.entries(paletas ?? {})) {
      for (const [codigo, hex] of Object.entries(colores)) {
        const color = colorGuardado(hex);
        if (!color || !esColorLibre(color)) continue;
        const seis = color.hex.slice(0, 7);
        const c = contraste(seis, fondo);
        const clave = `${lista}|${codigo}`;
        if (c >= CONTRASTE_GRAFICO || vistos.has(clave)) continue;
        vistos.add(clave);
        const nombre = rotulos[lista]?.[codigo] ?? codigo;
        out.push({
          nivel: "aviso",
          texto: `El color ${color.nombre.slice(0, 7)} de "${nombre}" casi no se distingue del fondo en el tema ${modo} (contraste de ${c.toFixed(1)} a 1; se pide al menos ${CONTRASTE_GRAFICO} a 1).`,
        });
      }
    }
  }
  return out;
}
