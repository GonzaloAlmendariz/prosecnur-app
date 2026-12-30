// Qué dice la maqueta de cada ranura: el tipo de gráfico, la pregunta que muestra y, si cruza más de una, las bases
// (actores). La geometría es la de la composición del tipo de lámina, la misma que dibuja el motor.

import { nombreVisibleDeFuente } from "../baseDeReferencia";
import type { GraficadorRef, Slide, VarInfo } from "../../../api/client";
import { composicionDe, LAMINA_PULGADAS, numeroDeRanura } from "../iconos/composicion";
import { cleanInferredVariableTitle } from "../slideAutoTitle";
import { SLIDE_GRAF_SLOTS } from "../store";
import { parseVarRef } from "../useVariables";
import { nombreDeRefSinVariable } from "./indicadoresComoVariables";
import { barraExtraDeBloque, opcionesActivas, resolverBarraExtra, type BarraExtra } from "../barraExtra";
import { leerTwoBox } from "./tarjetaGrafico/twoBox";
import { disposicionDe } from "./disposicion/modeloDisposicion";
import { filtrosDeLaLamina } from "./filtrosDeLaLamina";
import { firmaOpciones, resolverPaleta, type MapaPaletas, type VinculosPaletas } from "../paletasResolver";

type VarLike = VarInfo & { source?: string };

export type RanuraMaqueta = {
  /** Número del gráfico (1-based) o null en una ranura de cifra sin slot. */
  k: number | null;
  slot: string | null;
  /** Caja en fracción de la lámina. */
  rect: { x: number; y: number; w: number; h: number };
  graficador: string | null;
  /** Pregunta (etiqueta) del primer bloque; null si la ranura está vacía. */
  pregunta: string | null;
  /** Cuántas preguntas más muestra el gráfico además de la primera. */
  masPreguntas: number;
  /** Cada pregunta (bloque) del gráfico con su escala y los colores que le tocan. */
  preguntas: PreguntaMaqueta[];
  /** true: todas las preguntas usan la misma escala (y por eso la misma paleta). */
  mismaEscala: boolean;
  /** «categorias»: cada opción con su color (apiladas, tortas); «uno»: barras de un solo color con la mayor resaltada,
   *  salvo que la lista tenga paleta propia (entonces se pinta con ella). */
  pinta: "categorias" | "uno";
  /** Sólo con «uno»: la barra más alta va en otro tono (opción del gráfico `resaltar_mayor`). */
  resaltaMayor: boolean;
  /** Bases (actores) que cruza, sólo cuando son más de una. */
  bases: string[];
  /** Columnas encendidas en el gráfico: Top Two Box y, a su lado, Bottom Two Box. */
  twoBox: { ttb: boolean; btb: boolean; etiquetas?: string[] };
  /** Los args del gráfico, tal cual (la ficha lee de ahí la lectura y los ajustes). */
  args: Record<string, unknown>;
  /** Bloques del gráfico (multiapiladas «Bloques»); uno solo en los demás. */
  bloques: { titulo: string | null; ttb: boolean }[];
  /** El título que el plan declara para el gráfico (`titulo`, o el de sus overrides): el motor lo pone sobre el panel
   *  (`title_slide`, CCSS-UI-2). `null` si no declara ninguno. */
  tituloPanel: string | null;
  /** La primera pregunta del gráfico tal como la escribe el plan (`var` o `base$var`); para pedir sus conteos. */
  variable: string | null;
};

type Presets = Readonly<Record<string, Readonly<Record<string, unknown>>>>;

/** Los gráficos que pintan cada categoría con su color (los demás son de un solo color, como el recetario). */
export const GRAFICOS_POR_CATEGORIA: ReadonlySet<string> = new Set(["p_barras_apiladas", "p_barras_multiapiladas", "p_pie", "p_donut", "p_barras_divergentes"]);

const verdadero = (v: unknown) => v === true || v === "true";

/**
 * Cómo pinta el gráfico: cada categoría con su color (apiladas, tortas, o una lista con paleta propia) o en un solo
 * color. Barras agrupadas con una sola serie (sin "Dividir por") salen de un color y sin leyenda aunque la lista tenga
 * paleta, salvo con "Un color por opción" (`colorear_por_opcion`, también en `overrides`): así lo dibuja el motor.
 */
export function pintaDeRanura(
  graficador: string,
  preguntas: ReadonlyArray<{ cruce: string | null; opciones: ReadonlyArray<{ color?: string | null }> }>,
  args: Readonly<Record<string, unknown>>,
): "categorias" | "uno" {
  if (GRAFICOS_POR_CATEGORIA.has(graficador)) return "categorias";
  if (graficador === "p_barras_agrupadas" && !preguntas.some((q) => q.cruce)) {
    const ov = args.overrides && typeof args.overrides === "object" ? (args.overrides as Record<string, unknown>) : {};
    if (!verdadero(args.colorear_por_opcion) && !verdadero(ov.colorear_por_opcion)) return "uno";
  }
  return preguntas.some((q) => q.opciones.some((o) => o.color)) ? "categorias" : "uno";
}

/** Colores del recetario: barras de un solo color en azul institucional; con «resaltar la mayor», las demás en gris
 *  azulado; dos opciones (dicotomía) en azul y celeste (`.std_paleta("dicotomica")`). */
export const COLOR_MAYOR = "#081F5C";
export const COLOR_RESTO = "#8A93A8";
export const COLOR_SEGUNDA = "#9DC3E6";

/** `codigo`: el `name` de la opción en el instrumento (excluir_opciones lo escribe por código). */
export type OpcionMaqueta = { rotulo: string; color: string | null; codigo?: string };
/** `ttb`: la columna Top Two Box de ESA pregunta (en multi-apiladas cada bloque decide la suya). */
export type PreguntaMaqueta = {
  titulo: string; opciones: OpcionMaqueta[]; ttb: boolean;
  /** El bloque pide la columna y no tiene elegidas sus respuestas: el motor la omite. */ ttbPendiente?: boolean;
  /** Bases (actores) de ESTA pregunta, legibles; vacío en un informe de una base. */ bases: string[];
  /** Bloque (0-based) al que pertenece. */ bloque: number;
  /** Cuántas barras dibuja: una por público (temas), una por grupo del cruce o una sola. */ filas: number;
  /** Grupos del cruce, si la pregunta se abre por grupos («Sexo»). */ cruce: string | null;
};
export type ColoresMaqueta = { paletas: MapaPaletas; vinculos?: VinculosPaletas };

/** La escala de una pregunta (las opciones de su lista) con el color que le da la paleta de esa lista, si tiene. */
export function escalaDe(info: VarLike | undefined, colores: ColoresMaqueta | undefined): OpcionMaqueta[] {
  const choices = info?.choices ?? [];
  if (!choices.length) return [];
  const res = colores && info?.list_name ? resolverPaleta({ list_name: info.list_name, choices }, colores.paletas, colores.vinculos) : null;
  const pal = res ? (colores?.paletas[res.clave] as Record<string, unknown> | undefined) : undefined;
  return choices.map((c) => {
    const v = pal?.[c.label];
    return { rotulo: c.label, color: typeof v === "string" && v.trim() ? v.trim() : null, codigo: c.name };
  });
}

/** ¿El bloque dibuja su columna Top Two Box? Su `barra_extra` manda; sin ella, la de la lámina. */
export function ttbDeBloque(bloque: unknown, lamina: BarraExtra | undefined): boolean {
  return opcionesActivas(resolverBarraExtra({ bloque: barraExtraDeBloque(bloque), lamina }).valor).includes("top2box");
}

/** Las columnas Two Box encendidas en el gráfico. Sin categorías elegidas el motor la omite, pero la tarjeta ya lo avisa:
 *  la maqueta la muestra en cuanto se enciende, para que el cambio se vea. */
export function twoBoxDeGrafico(graficador: string | null, args: Record<string, unknown>, presets: Presets): { ttb: boolean; btb: boolean; etiquetas?: string[] } {
  if (!graficador) return { ttb: false, btb: false };
  const e = leerTwoBox(graficador, args, presets);
  if (!e) return { ttb: false, btb: false };
  if (e.forma === "por_bloque") {
    const bloques = Array.isArray(args.bloques) ? args.bloques : [];
    const ttb = bloques.length > 0 ? bloques.some((b) => ttbDeBloque(b, e.valor)) : e.top.activa;
    return { ttb, btb: false };
  }
  return { ttb: e.top.activa, btb: e.top.activa && e.bottom.activa, etiquetas: e.top.etiquetas };
}

const normalizarRotulo = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase();

/**
 * ¿El Top Two Box sale en ESTA pregunta? Con categorías declaradas que no existen en su escala (las de acuerdo del
 * informe sobre una pregunta de género) el motor lo omite sin avisar (`.box_decidir`), así que la maqueta tampoco lo
 * promete (lámina 1 de Arte). Sin categorías declaradas se muestra: la tarjeta avisa que faltan.
 */
export function twoBoxEnPregunta(activa: boolean, etiquetas: readonly string[] | undefined, opciones: readonly { rotulo: string }[]): boolean {
  if (!activa) return false;
  if (!opciones.length) return true;
  // Sin categorías declaradas el motor lo omite en una lista sin orden (`sin_orden`) y avisa en una escala: la maqueta lo
  // muestra sólo donde el aviso de la tarjeta tiene sentido.
  // Ni en una escala corta (menos de 3, `escala_corta`): Sí/No no tiene «dos mejores» que elegir (CCSS-UI-1).
  if (!etiquetas?.length) return opciones.length >= 3 && tienePistasDeOrden(opciones.map((o) => o.rotulo));
  const escala = new Set(opciones.map((o) => normalizarRotulo(o.rotulo)));
  return etiquetas.some((e) => escala.has(normalizarRotulo(e)));
}

/** `.CATEGORIAS_RESIDUALES` del motor (graficos_espec_categorica.R): anclado al inicio, como allí. */
const RESIDUALES_ORDEN = /^(Otro|Otros|No sabe|Ninguna|Ninguno|Prefiero no)/i;
const PREFIJO_ROMANO = "(ciclo|nivel|grado|semestre|año|ano|curso|modulo|módulo)";
const RE_ROMANO = new RegExp(`^(${PREFIJO_ROMANO}\\s+)?([ivx]+)(\\s+${PREFIJO_ROMANO})?$`);
const VALORES_ROMANOS: Record<string, number> = { i: 1, v: 5, x: 10 };
function romanoAEntero(r: string): number {
  let total = 0;
  for (let k = 0; k < r.length; k++) {
    const v = VALORES_ROMANOS[r[k]], sig = VALORES_ROMANOS[r[k + 1]] ?? 0;
    total += v < sig ? -v : v;
  }
  return total;
}
function enteroARomano(n: number): string {
  const tabla: [number, string][] = [[10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]];
  let out = "";
  for (const [v, r] of tabla) while (n >= v) { out += r; n -= v; }
  return out;
}
/** Port de `.goc_pistas_romanos` (graficos_orden_romanos.R): todas son un romano de I a XXX bien escrito, solo o con
 *  «ciclo», «nivel», «grado»…; al menos dos. */
export function sonRomanos(rotulos: readonly string[]): boolean {
  const e = rotulos.map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (e.length < 2) return false;
  return e.every((x) => {
    const m = RE_ROMANO.exec(x);
    if (!m) return false;
    const n = romanoAEntero(m[3]);
    return n >= 1 && n <= 30 && enteroARomano(n) === m[3];
  });
}
/**
 * ¿Las respuestas tienen un orden propio? Port de `.goc_pistas_orden` (api/R/graficos_orden_categorias.R): cifras,
 * grados académicos, ordinales, números romanos o palabras de gradación. Las residuales no cuentan.
 */
export function tienePistasDeOrden(rotulos: readonly string[]): boolean {
  const utiles = rotulos.filter((e) => e && e.trim() && !RESIDUALES_ORDEN.test(e));
  const t = utiles.map((e) => e.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
  if (t.length < 2) return false;
  if (t.filter((e) => /[0-9]/.test(e)).length / t.length >= 0.5) return true;
  const cuenta = (re: RegExp) => t.filter((e) => re.test(e)).length;
  if (cuenta(/\b(bachiller|licenciad|magister|maestri|maestr|doctor|doctorado|posgrado|primaria|secundaria|tecnic|superior|inicial)/) >= 2) return true;
  if (cuenta(/\b(primer|segund|tercer|cuart|quint|sext|septim|setim|octav|noven|decim)/) >= 2) return true;
  if (sonRomanos(utiles)) return true;   // «VI», «VII», «Ciclo IX»
  return cuenta(/\b(nada|poco|algo|mucho|muy|totalmente|siempre|nunca|a veces|rara vez|bajo|medio|alto|acuerdo|desacuerdo|satisfech|insatisfech|malo|bueno|regular|excelente|pesimo|nivel|menos de|mas de|a mas)\b/) >= 2;
}

/** `titulo` del gráfico, con los overrides mandando (`el$overrides$titulo %||% el$title_slide`, lamina_compositor.R). */
export function tituloDelGrafico(args: Readonly<Record<string, unknown>>): string | null {
  const ov = (args.overrides && typeof args.overrides === "object" ? args.overrides : {}) as Record<string, unknown>;
  for (const t of [ov.titulo, args.titulo]) if (typeof t === "string" && t.trim()) return t.trim();
  return null;
}

function refsDe(v: unknown): string[] {
  if (typeof v === "string") return v.trim() ? [v.trim()] : [];
  if (Array.isArray(v)) return v.flatMap(refsDe);
  if (v && typeof v === "object") return Object.values(v as Record<string, unknown>).flatMap(refsDe);
  return [];
}

/** «estudiantes» → «Estudiantes»; «personal_admin» → «Personal admin». */
/** El nombre visible de una base: el de Carga, nunca el identificador `default` (P38: "Default, todas las de escala"). */
export function nombreBase(source: string): string {
  if (source.trim().toLowerCase() === "default") return nombreVisibleDeFuente(source);
  const t = source.replace(/[_-]+/g, " ").trim();
  return t ? t[0].toLocaleUpperCase("es") + t.slice(1) : source;
}

/** `etiquetas`: las categorías del Top Two Box que declara su bloque (`top2box_labels`), si las declara. */
type Grupo = { titulo: string | null; refs: string[]; ttb?: boolean; etiquetas?: string[]; bloque: number; cruce: string | null; comodin?: boolean };

/** Todas las preguntas (`var` o `base$var`) que dibuja un gráfico, en el orden en que salen. */
export function preguntasDelGrafico(args: Record<string, unknown>): string[] {
  return gruposDe(args).flatMap((g) => g.refs);
}

/** Las preguntas de un gráfico: por bloque (multilista) y por tema (`vars` como objeto, con su `titulos_grupo`); una
 *  lista plana es una pregunta por variable. Las variables equivalentes entre bases de un mismo tema son UNA pregunta. */
/** El cruce que abre las preguntas por grupos (`modo` cruce, o var_cruce con lista): la variable de `cruces`. */
const MODOS_MULTIAPILADAS = new Set(["var", "cruce", "var_cruce", "multilista"]);

function cruceDe(args: Record<string, unknown>): string | null {
  const c = typeof args.cruces === "string" ? args.cruces.trim() : Array.isArray(args.cruces) && typeof args.cruces[0] === "string" ? String(args.cruces[0]).trim() : "";
  // M7: los gráficos de una pregunta cruzan con `cruces` (apiladas, agrupadas), `cruce` (numérico, caja, media y rango)
  // o `grupo` (histograma); sin `modo`, ese cruce son los grupos de la lámina.
  if (!MODOS_MULTIAPILADAS.has(String(args.modo ?? ""))) {
    const uno = c || [args.cruce, args.grupo].find((x): x is string => typeof x === "string" && !!x.trim())?.trim() || "";
    return uno || null;
  }
  if (!c) return null;
  const nombrados = !!args.vars && typeof args.vars === "object" && !Array.isArray(args.vars);
  return args.modo === "cruce" || (args.modo === "var_cruce" && !nombrados) ? c : null;
}

function gruposDe(args: Record<string, unknown>, bloque = 0, lamina?: BarraExtra): Grupo[] {
  if (Array.isArray(args.bloques)) {
    return args.bloques.flatMap((b, i) => {
      if (!b || typeof b !== "object") return [];
      const ttb = ttbDeBloque(b, lamina);
      const lab = (b as Record<string, unknown>).top2box_labels;
      const etiquetas = Array.isArray(lab) ? lab.filter((x): x is string => typeof x === "string") : undefined;
      return gruposDe(b as Record<string, unknown>, i).map((g) => ({ ...g, ttb, etiquetas }));
    });
  }
  const cruce = cruceDe(args);
  const titulos = (args.titulos_grupo && typeof args.titulos_grupo === "object" ? args.titulos_grupo : {}) as Record<string, unknown>;
  if (args.vars && typeof args.vars === "object" && !Array.isArray(args.vars)) {
    return Object.entries(args.vars as Record<string, unknown>).map(([k, v]) => ({
      titulo: typeof titulos[k] === "string" && (titulos[k] as string).trim() ? (titulos[k] as string).trim() : null,
      refs: refsDe(v), bloque, cruce,
    }));
  }
  // M5 (catálogo del recetario): la matriz de cuadrantes declara `temas`, no `var`: sin esto la ficha decía «Falta
  // elegir la pregunta» con el gráfico completo.
  if (args.temas && typeof args.temas === "object" && !Array.isArray(args.temas)) {
    return Object.entries(args.temas as Record<string, unknown>).map(([k, v]) => ({ titulo: k, refs: refsDe(v), bloque, cruce }));
  }
  // Pregunta filtro y subpregunta (recetario p192–p194): las dos preguntas, primero la que habilita.
  if (typeof args.subpregunta === "string") {
    return ["var", "subpregunta"].flatMap((k) => refsDe(args[k])).map((r) => ({ titulo: null, refs: [r], bloque, cruce }));
  }
  // Q2-6 (prueba con Arte): la cobertura lee públicos (`bases`), no preguntas; la ficha decía «Falta elegir la pregunta».
  if (Array.isArray(args.bases)) {
    const bases = args.bases.filter((b): b is string => typeof b === "string" && !!b.trim());
    if (bases.length) return bases.map((b) => ({ titulo: nombreBase(b.trim()), refs: [], bloque, cruce }));
  }
  const refs = ["var", "vars", "variable", "variables"].flatMap((k) => refsDe(args[k]));
  // Las láminas de resumen eligen sus preguntas con una regla (ADR 0135 §2): sin lista declarada, la regla las elige.
  if (!refs.length && args.regla && typeof args.regla === "object" && !Array.isArray(args.regla)) {
    return [{ titulo: PREGUNTAS_DE_LA_REGLA, refs: [], bloque, cruce }];
  }
  const porNombre = new Map<string, { titulo: string | null; refs: string[]; comodin: boolean }>();
  for (const r of refs) {
    const pr = parseVarRef(r);
    // `base$*` (todas las de escala de esa base) es un grupo por público, no una pregunta llamada «*» compartida.
    const comodin = pr.name === "*" && !!pr.source;
    const clave = comodin ? r : pr.name;
    const previo = porNombre.get(clave);
    porNombre.set(clave, {
      titulo: comodin ? `${nombreBase(pr.source as string)}, todas las de escala` : null,
      refs: [...(previo?.refs ?? []), r],
      comodin,
    });
  }
  return [...porNombre.values()].map((g) => ({ titulo: g.titulo, refs: g.refs, bloque, cruce, comodin: g.comodin }));
}

/** Las preguntas de una lámina de resumen sin lista declarada (ADR 0135 §2). */
export const PREGUNTAS_DE_LA_REGLA = "Preguntas que elige la regla";

/** ¿El rótulo nombra una selección (`base$*` o la regla de un resumen) y no una pregunta? */
export function esRotuloDeSeleccion(texto: string | null | undefined): boolean {
  const t = (texto ?? "").trim();
  return t === TODAS_LAS_DE_ESCALA || t === PREGUNTAS_DE_LA_REGLA || t.endsWith(", todas las de escala");
}

/** El grupo `base$*` de un estudio de una sola base. */
export const TODAS_LAS_DE_ESCALA = "Todas las preguntas de escala";

export function ranurasDeMaqueta(slide: Pick<Slide, "tipo" | "payload">, variables: readonly VarLike[], presets: Presets = {}, colores?: ColoresMaqueta): RanuraMaqueta[] {
  const slots = SLIDE_GRAF_SLOTS[slide.tipo] ?? [];
  // La disposición que eligió el analista (la de cinco gráficos, «3+2» o «2+3»): la maqueta acomoda sus ranuras a ella.
  const comp = composicionDe(slide.tipo, slots, disposicionDe(slide));
  if (comp.fuente === "estructura") return [];
  const payload = (slide.payload ?? {}) as Record<string, unknown>;
  // Las bases del estudio que se ven desde aquí: las de sus variables y las que nombra la propia lámina (`base$*`).
  const basesVistas = new Set(variables.map((v) => v.source).filter((x): x is string => !!x));
  for (const slot of slots) {
    const g = payload[slot] as GraficadorRef | undefined;
    const a = g && typeof g === "object" ? g.args : null;
    if (!a) continue;
    for (const r of preguntasDelGrafico(a as Record<string, unknown>)) {
      const pr = parseVarRef(r);
      if (pr.source) basesVistas.add(pr.source);
    }
  }
  const unaBase = basesVistas.size <= 1;
  return comp.ranuras
    .filter((r) => r.tipo !== "texto")
    .map((r) => {
      const ref = r.slot ? (payload[r.slot] as GraficadorRef | undefined) : undefined;
      const args = (ref && typeof ref === "object" ? ref.args : null) ?? {};
      const lamina = leerTwoBox(ref?.graficador ?? "", args as Record<string, unknown>, presets)?.valor;
      // Con una sola base en el estudio no hay público que nombrar: "Todas las preguntas de escala", no "Base principal, …".
      const grupos = gruposDe(args as Record<string, unknown>, 0, lamina)
        .filter((g) => g.refs.length > 0 || g.titulo)
        .map((g) => (g.comodin && unaBase ? { ...g, titulo: TODAS_LAS_DE_ESCALA } : g));
      const refs = grupos.flatMap((g) => g.refs);
      const bases = [...new Set(refs.map((x) => parseVarRef(x).source).filter((s): s is string => !!s))];
      const primera = refs[0] ? parseVarRef(refs[0]) : null;
      const info = primera
        ? variables.find((v) => v.name === primera.name && (!primera.source || !v.source || v.source === primera.source))
        : undefined;
      const pregunta = grupos[0]?.titulo ?? (primera ? cleanInferredVariableTitle(info?.label) ?? nombreDeRefSinVariable(refs[0], primera.name) : null);
      const buscar = (ref: string) => {
        const pr = parseVarRef(ref);
        return variables.find((v) => v.name === pr.name && (!pr.source || !v.source || v.source === pr.source));
      };
      const twoBox = twoBoxDeGrafico(ref?.graficador ?? null, args as Record<string, unknown>, presets);
      const preguntas: PreguntaMaqueta[] = grupos.map((g) => {
        const iv = g.refs[0] ? buscar(g.refs[0]) : undefined;
        const titulo = g.titulo ?? cleanInferredVariableTitle(iv?.label) ?? (g.refs[0] ? nombreDeRefSinVariable(g.refs[0], parseVarRef(g.refs[0]).name) : "");
        const basesQ = [...new Set(g.refs.map((x) => parseVarRef(x).source).filter((x): x is string => !!x))];
        const cruceInfo = g.cruce ? buscar(g.cruce) : undefined;
        const filas = g.cruce ? Math.max(1, cruceInfo?.choices?.length ?? 2) : Math.max(1, g.refs.length);
        const opciones = escalaDe(iv, colores);
        const ttb = twoBoxEnPregunta(g.ttb ?? twoBox.ttb, g.etiquetas ?? twoBox.etiquetas, opciones);
        return {
          ...(ttb && g.ttb && opciones.length && !g.etiquetas?.length ? { ttbPendiente: true } : {}),
          // El bloque enciende su columna, pero la pregunta decide si sale: un Sí/No no tiene «dos mejores» (motor, `.box_decidir`).
          titulo, opciones, ttb, bases: bases.length > 1 ? basesQ.map(nombreBase) : [],
          bloque: g.bloque, filas, cruce: g.cruce ? cleanInferredVariableTitle(cruceInfo?.label) ?? parseVarRef(g.cruce).name : null,
        };
      });
      const bloquesArgs = Array.isArray((args as Record<string, unknown>).bloques) ? ((args as Record<string, unknown>).bloques as unknown[]) : null;
      const bloques = bloquesArgs
        ? bloquesArgs.map((b) => {
          const o = (b && typeof b === "object" ? b : {}) as Record<string, unknown>;
          return { titulo: typeof o.titulo === "string" && o.titulo.trim() ? o.titulo.trim() : null, ttb: ttbDeBloque(o, lamina) };
        })
        : [{ titulo: null, ttb: twoBox.ttb }];
      const firmas = new Set(preguntas.map((q) => firmaOpciones(q.opciones.map((o) => o.rotulo))).filter(Boolean));
      return {
        k: numeroDeRanura(slots, r.slot),
        slot: r.slot,
        rect: { x: r.x / LAMINA_PULGADAS.w, y: r.y / LAMINA_PULGADAS.h, w: r.w / LAMINA_PULGADAS.w, h: r.h / LAMINA_PULGADAS.h },
        graficador: ref?.graficador ?? null,
        pregunta,
        masPreguntas: Math.max(0, grupos.length - 1),
        preguntas,
        mismaEscala: firmas.size <= 1,
        pinta: pintaDeRanura(ref?.graficador ?? "", preguntas, args as Record<string, unknown>),
        resaltaMayor: ((args as Record<string, unknown>).overrides as Record<string, unknown> | undefined)?.resaltar_mayor === true
          || (args as Record<string, unknown>).resaltar_mayor === true,
        bases: bases.length > 1 ? bases.map(nombreBase) : [],
        twoBox,
        args: args as Record<string, unknown>,
        bloques,
        tituloPanel: tituloDelGrafico(args as Record<string, unknown>),
        variable: refs[0] ?? null,
      };
    });
}


/** «52 docentes, 172 estudiantes y 15 administrativos»: la enumeración que el motor usa en la base. */
function enumerar(partes: string[]): string {
  return partes.length <= 1 ? partes.join("") : `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`;
}

/**
 * La base que el motor escribirá al pie si nadie la cambia: quiénes respondieron la (primera) pregunta del gráfico, por
 * base, con el formato del informe («Base: %s»). `null` si no se puede saber desde aquí (sin conteos o varios gráficos,
 * donde cada uno lleva la suya debajo).
 */
export function baseAutomatica(
  slide: Pick<Slide, "tipo" | "payload">,
  variables: readonly VarLike[],
  formato = "Base: %s",
  nFiltrada: number | null = null,
): string | null {
  const porPublico = basesPorPublico(slide, variables, nFiltrada);
  if (!porPublico) return null;
  // En el orden de las bases del estudio, como lo escribe el motor (lámina 13 de Arte decía "docentes, estudiantes,
  // administrativos" porque seguía la aparición de las preguntas y el PPT salía "docentes, administrativos y estudiantes").
  const posicion = (fuente: string) => { const i = variables.findIndex((x) => x.source === fuente); return i < 0 ? Number.MAX_SAFE_INTEGER : i; };
  const partes = [...porPublico].sort(([a], [b]) => posicion(a) - posicion(b))
    .map(([fuente, n]) => (fuente ? `${n} ${fuente.replace(/[_-]+/g, " ")}` : `${n} respuestas`));
  if (!partes.length) return null;
  return formato.includes("%s") ? formato.replace("%s", enumerar(partes)) : `Base: ${enumerar(partes)}`;
}

/**
 * La n de la base de una lámina con UN público (revamp del formato): la que el formato escribe con su texto ("Base: 617"
 * o "617 respuestas de la muestra total (100%)"). Con varios públicos, o sin conteos, `null`: entonces el pie dice cada
 * público por su nombre (`baseAutomatica`).
 */
export function nBaseDeLamina(slide: Pick<Slide, "tipo" | "payload">, variables: readonly VarLike[], nFiltrada: number | null = null): number | null {
  const porPublico = basesPorPublico(slide, variables, nFiltrada);
  return porPublico && porPublico.size === 1 ? [...porPublico.values()][0] : null;
}

/** La primera pregunta del único gráfico de la lámina (su referencia), o null. */
export function preguntaDeLamina(slide: Pick<Slide, "tipo" | "payload">): string | null {
  const graficos = (SLIDE_GRAF_SLOTS[slide.tipo] ?? []).map((sl) => (slide.payload as Record<string, unknown>)[sl]).filter(Boolean);
  if (graficos.length !== 1) return null;
  const args = ((graficos[0] as GraficadorRef).args ?? {}) as Record<string, unknown>;
  return gruposDe(args).flatMap((g) => g.refs)[0] ?? null;
}

/**
 * La primera pregunta del gráfico de un hueco de la lámina (`slot`), o null. A diferencia de `preguntaDeLamina`, sirve
 * en láminas con varios gráficos: el editor de un gráfico sabe en qué hueco está.
 */
export function preguntaDelHueco(slide: Pick<Slide, "payload">, slot: string): string | null {
  const ref = (slide.payload as Record<string, unknown>)[slot] as GraficadorRef | undefined;
  return preguntasDelGrafico((ref?.args ?? {}) as Record<string, unknown>)[0] ?? null;
}

/**
 * Los filtros del único gráfico de la lámina como texto (`filtrosDeLaLamina`), o "" si no tiene o si la lámina lleva
 * varios gráficos. Una lámina de un servicio del grupo que se repite lleva `{ current_code: "acnur" }`.
 */
export function filtrosDelGraficoUnico(slide: Pick<Slide, "tipo" | "payload">): string {
  const graficos = (SLIDE_GRAF_SLOTS[slide.tipo] ?? []).map((sl) => (slide.payload as Record<string, unknown>)[sl]).filter(Boolean);
  if (graficos.length !== 1) return "";
  const args = ((graficos[0] as GraficadorRef).args ?? {}) as Record<string, unknown>;
  return filtrosConValor(args.filtros) ? filtrosDeLaLamina(args.filtros) : "";
}

/** Las respuestas que el único gráfico de la lámina oculta ("Opciones a ocultar"), por código o por etiqueta. */
export function ocultasDelGraficoUnico(slide: Pick<Slide, "tipo" | "payload">): string[] {
  const graficos = (SLIDE_GRAF_SLOTS[slide.tipo] ?? []).map((sl) => (slide.payload as Record<string, unknown>)[sl]).filter(Boolean);
  if (graficos.length !== 1) return [];
  return ocultasDe(((graficos[0] as GraficadorRef).args ?? {}) as Record<string, unknown>);
}

function ocultasDe(args: Record<string, unknown>): string[] {
  const ov = (args.overrides && typeof args.overrides === "object" ? args.overrides : {}) as Record<string, unknown>;
  return [args.excluir_opciones, ov.excluir_opciones].flatMap((v) => (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : []))
    .map((v) => String(v).trim()).filter(Boolean);
}

/** ¿Algún filtro con valor? Un `{ current_code: "" }` o una regla sin valor no acota nada, como en el motor. */
function filtrosConValor(f: unknown): boolean {
  const conValor = (v: unknown): boolean => (Array.isArray(v) ? v.some(conValor) : v !== null && v !== undefined && String(v).trim() !== "");
  if (Array.isArray(f)) return f.some((r) => r && typeof r === "object" && conValor((r as Record<string, unknown>).value));
  if (f && typeof f === "object") return Object.values(f as Record<string, unknown>).some(conValor);
  return false;
}

/**
 * Por público, el mayor n de las preguntas del único gráfico de la lámina; null si no se puede saber desde aquí.
 * Con filtros (la lámina de un servicio del grupo que se repite), el `n_non_empty` de la variable cuenta la tabla entera
 * (868 filas de todos los servicios) y el motor escribe la base del filtro (372 de ACNUR): sin `nFiltrada`, contada con
 * los filtros de la lámina (`useNBaseFiltrada`), no se sabe y no se inventa (ítem 23 del checklist de ACNUR).
 */
function basesPorPublico(slide: Pick<Slide, "tipo" | "payload">, variables: readonly VarLike[], nFiltrada: number | null = null): Map<string, number> | null {
  const graficos = (SLIDE_GRAF_SLOTS[slide.tipo] ?? []).map((sl) => (slide.payload as Record<string, unknown>)[sl]).filter(Boolean);
  if (graficos.length !== 1) return null;   // con varios gráficos, cada uno lleva su base debajo
  const args = ((graficos[0] as GraficadorRef).args ?? {}) as Record<string, unknown>;
  if (filtrosConValor(args.filtros)) {
    const refsFiltradas = gruposDe(args).flatMap((g) => g.refs);
    if (refsFiltradas.length !== 1 || typeof nFiltrada !== "number" || !Number.isFinite(nFiltrada)) return null;
    return new Map([[parseVarRef(refsFiltradas[0]).source ?? "", nFiltrada]]);
  }
  // Con una opción oculta la base es la de las que quedan, contada en `useNBaseFiltrada`; en una múltiple no cambia.
  if (typeof nFiltrada === "number" && ocultasDe(args).length) {
    const unicas = gruposDe(args).flatMap((g) => g.refs);
    if (unicas.length === 1) return new Map([[parseVarRef(unicas[0]).source ?? "", nFiltrada]]);
  }
  // Todos los públicos de la lámina, no sólo los de la primera pregunta: con temas de públicos distintos (Arte, lámina 10:
  // docentes y administrativos en el primero, docentes y estudiantes en el resto) el pie decía otra cosa que los chips y
  // que el motor, que escribe la unión. Por público, el mayor n de sus preguntas.
  const refs = gruposDe(args).flatMap((g) => g.refs);
  const porPublico = new Map<string, number>();
  for (const ref of refs) {
    const pr = parseVarRef(ref);
    const v = variables.find((x) => x.name === pr.name && (!pr.source || !x.source || x.source === pr.source));
    const n = (v as { n_non_empty?: number } | undefined)?.n_non_empty;
    if (typeof n !== "number" || !Number.isFinite(n)) return null;
    const clave = pr.source ?? "";
    porPublico.set(clave, Math.max(porPublico.get(clave) ?? 0, n));
  }
  return porPublico;
}
