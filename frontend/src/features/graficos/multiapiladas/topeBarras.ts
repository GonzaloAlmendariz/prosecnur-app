// Una multiapilada lleva a lo más seis barras (Gonzalo, 2026-10-14: "mejor limitamos multiapiladas a 6 barras
// únicamente"), salvo una sola premisa comparada entre públicos, que llega a nueve (2026-12-20). El motor aplica la misma cifra en `api/R/graficos_multiapiladas_tope.R`; aquí se cuenta lo que el
// editor sabe para avisar antes de exportar y no dejar agregar la séptima.
//
// Una barra es una fila dibujada:
//   - `var`: una por pregunta de `vars`;
//   - `var_cruce` con públicos (`vars` = {tema: [refs]}): una por referencia de cada tema;
//   - `multilista`: la suma de sus bloques.
// Los modos que abren por las categorías de un grupo (`cruce`, `var_cruce` con `cruces`) no se cuentan: el editor no
// sabe cuántas categorías saldrán y el motor avisa por su cuenta. Esa parte no suma, y el conteo deja de ser exacto.

export const MAX_BARRAS_MULTIAPILADAS = 6;

// Gonzalo, 2026-12-20 (prueba Acredita): una sola premisa que compara más de seis públicos entra en una lámina hasta
// nueve; con dos premisas o más sigue el tope de seis y la premisa grande viaja sola (reporte_plan_particion.R).
export const MAX_PUBLICOS_POR_PREMISA = 9;

export type ConteoBarras = {
  /** Barras que el editor puede contar (con bloques por grupos, es un mínimo). */
  barras: number;
  /** `false` si alguna parte abre por categorías y no se pudo contar. */
  exacto: boolean;
  /** Barras que admite esta multiapilada: 9 si es una sola premisa por públicos, 6 en lo demás. */
  tope?: number;
};

const topeDe = (c: ConteoBarras): number => c.tope ?? MAX_BARRAS_MULTIAPILADAS;

const refsDe = (valor: unknown): string[] => {
  if (typeof valor === "string") return valor.trim() ? [valor] : [];
  if (Array.isArray(valor)) return valor.filter((v): v is string => typeof v === "string" && v.trim().length > 0);
  return [];
};

const esObjeto = (valor: unknown): valor is Record<string, unknown> =>
  !!valor && typeof valor === "object" && !Array.isArray(valor);

const tieneCruce = (args: Record<string, unknown>) => refsDe(args.cruces).length > 0 || refsDe(args.cruce).length > 0;

/**
 * "Una barra por pregunta" con la misma pregunta en dos bases o más (`docentes$p3_4`, `estudiantes$p3_4`): es una
 * premisa entre públicos, como el informe que arma una lámina por premisa (prueba Acredita, 2026-12-20).
 */
function esUnaPremisaEntrePublicos(refs: string[]): boolean {
  if (refs.length < 2) return false;
  const partes = refs.map((r) => { const i = r.indexOf("$"); return i > 0 ? { base: r.slice(0, i), variable: r.slice(i + 1) } : null; });
  if (partes.some((p) => !p)) return false;
  const variables = new Set(partes.map((p) => p!.variable));
  const bases = new Set(partes.map((p) => p!.base));
  return variables.size === 1 && bases.size === refs.length;
}

function conteoDe(args: Record<string, unknown>, anidado: boolean): ConteoBarras {
  const modo = typeof args.modo === "string" && args.modo ? args.modo : "var";
  if (modo === "multilista") {
    // Un bloque no puede ser otro «Combinar bloques»: no se sabe qué dibujaría.
    if (anidado) return { barras: 0, exacto: false };
    const bloques = Array.isArray(args.bloques) ? args.bloques.filter(esObjeto) : [];
    return bloques.reduce<ConteoBarras>((acc, b) => {
      const c = conteoDe(b, true);
      return { barras: acc.barras + c.barras, exacto: acc.exacto && c.exacto };
    }, { barras: 0, exacto: true });
  }
  if (modo === "cruce") return { barras: 0, exacto: false };
  if (modo === "var_cruce") {
    if (tieneCruce(args) || !esObjeto(args.vars)) return { barras: 0, exacto: false };
    const temas = Object.values(args.vars);
    const barras = temas.reduce<number>((acc, refs) => acc + refsDe(refs).length, 0);
    return { barras, exacto: true, ...(!anidado && temas.length === 1 ? { tope: MAX_PUBLICOS_POR_PREMISA } : {}) };
  }
  if (modo === "var") {
    const refs = refsDe(args.vars);
    return { barras: refs.length, exacto: true, ...(!anidado && esUnaPremisaEntrePublicos(refs) ? { tope: MAX_PUBLICOS_POR_PREMISA } : {}) };
  }
  return { barras: 0, exacto: false };
}

/** Lo que el editor sabe de las barras de una multiapilada. */
export function conteoBarrasMultiapiladas(args: Record<string, unknown> | null | undefined): ConteoBarras {
  return conteoDe(args ?? {}, false);
}

/** Barras de una multiapilada, o `null` si alguna parte abre por categorías y no se puede contar. */
export function contarBarrasMultiapiladas(args: Record<string, unknown> | null | undefined): number | null {
  const c = conteoBarrasMultiapiladas(args);
  return c.exacto ? c.barras : null;
}

/** ¿Pasa del tope? Con un conteo parcial, sólo si lo contado ya pasa. */
export function excedeTope(c: ConteoBarras): boolean {
  return c.barras > topeDe(c);
}

/** Barras que todavía caben. Nunca negativo. */
export function cupoBarras(c: ConteoBarras): number {
  return Math.max(0, topeDe(c) - c.barras);
}

/** Barras que quedan si se agrega otra premisa: con dos o más vuelve el tope de seis. */
export function cupoConOtraPremisa(c: ConteoBarras): number {
  return Math.max(0, MAX_BARRAS_MULTIAPILADAS - c.barras);
}

/** En cuántas láminas hay que partir `barras` para que ninguna pase del tope. */
export function laminasNecesarias(barras: number, tope: number = MAX_BARRAS_MULTIAPILADAS): number {
  return Math.max(1, Math.ceil(barras / tope));
}

/** Láminas que ocupa lo que lleva una lámina, por la multiapilada que más barras tiene; 1 si nada pasa del tope. */
export function laminasDeReparto(payload: unknown): number {
  const graficos = esObjeto(payload) ? Object.values(payload).filter(esObjeto) : [];
  return Math.max(1, ...graficos.map((g) => {
    if (g.graficador !== "p_barras_multiapiladas") return 1;
    const c = conteoBarrasMultiapiladas(esObjeto(g.args) ? g.args : null);
    return excedeTope(c) ? laminasNecesarias(c.barras, topeDe(c)) : 1;
  }));
}

/** "N de 6 barras" (o de 9 con una sola premisa), o "Al menos N de 6 barras" si una parte abre por categorías. */
export function rotuloConteoBarras(c: ConteoBarras): string {
  const base = `${c.barras} de ${topeDe(c)} barras`;
  return c.exacto ? base : `Al menos ${base}`;
}

type TemaConRefs = { vars: readonly string[] };

/**
 * ¿Cabe otro tema en «Públicos por tema»? Un tema nuevo ocupará lo que ocupan los que ya tienen preguntas (o todos los
 * públicos si ninguno tiene), y un tema todavía vacío ya reserva ese mismo lugar: si no, se podían sembrar temas vacíos
 * y pasar de seis al llenarlos.
 */
export function cabeOtroTema(temas: readonly TemaConRefs[], publicos: number, cupo: number): boolean {
  const ancho = Math.max(0, ...temas.map((t) => t.vars.length)) || Math.max(1, publicos);
  const reservado = temas.filter((t) => t.vars.length === 0).length * ancho;
  return cupo - reservado >= ancho;
}

/** Texto breve para un «agregar» deshabilitado por el tope. */
export const MOTIVO_TOPE = `Una multiapilada lleva hasta ${MAX_BARRAS_MULTIAPILADAS} barras, o ${MAX_PUBLICOS_POR_PREMISA} si es una sola premisa por públicos.`;
