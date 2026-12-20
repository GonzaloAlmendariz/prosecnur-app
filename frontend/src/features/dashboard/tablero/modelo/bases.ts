/**
 * Varias bases en un tablero (ADR 0151, contrato E3, sección 15).
 *
 * El documento guarda sus capas por base (`rotulos`, `excluidas`, `paletas`,
 * `agrupaciones`, `escalas`, `territorio`): un mismo nombre de pregunta es otra
 * pregunta en otra base. La base de una página es la suya o la predeterminada
 * del tablero; la de un bloque, la de su consulta o la de su página. Un bloque
 * que compara bases no tiene una sola.
 *
 * Todo lo que la pantalla lee de una capa pasa por `capasDe`, y todo lo que
 * escribe por `conCapa`: nadie indexa una capa por base a mano. Una base se cruza
 * por su nombre interno (el de Analítica) y se muestra con su rótulo.
 *
 * Archivo puro: lo comparten la app y el visor publicado.
 */

import type { Agrupacion, BaseComparada, Bloque, Escalas, FuenteDelTablero, Pagina, PaletasDeBase, Tablero, Territorio } from "./tipos";

/**
 * Clave de las capas de un documento sin base conocida (`TABLERO_BASE_SIN_ESTUDIO` en R): un estudio que
 * no declara bases. Nunca se muestra.
 */
export const BASE_SIN_ESTUDIO = "default";

export const CAPAS_POR_BASE = ["paletas", "rotulos", "excluidas", "agrupaciones", "escalas", "territorio"] as const;
export type CapaPorBase = (typeof CAPAS_POR_BASE)[number];

/** Las capas del documento para una base, en la forma plana que leen las pantallas. */
export type CapasDeBase = {
  base_datos: string;
  rotulos: Record<string, string>;
  excluidas: string[];
  paletas: PaletasDeBase;
  agrupaciones: Record<string, Agrupacion[]>;
  escalas: Escalas;
  territorio: Territorio | null;
};

const SIN_ROTULOS: Record<string, string> = Object.freeze({}) as Record<string, string>;
const SIN_EXCLUIDAS: string[] = Object.freeze([]) as unknown as string[];
const SIN_PALETAS: PaletasDeBase = Object.freeze({}) as PaletasDeBase;
const SIN_AGRUPACIONES: Record<string, Agrupacion[]> = Object.freeze({}) as Record<string, Agrupacion[]>;
const SIN_ESCALAS: Escalas = Object.freeze({ confirmadas: Object.freeze([]), descartadas: Object.freeze([]) }) as unknown as Escalas;

/**
 * La base con que calcula el tablero: la que fija el documento o, sin fijar, la activa que dice el motor
 * (`base_predeterminada` de `GET /tablero` y de `/fuente`). Sin ninguna de las dos (un documento suelto,
 * el visor de un paquete anterior), la única base que nombran sus capas.
 */
export function basePredeterminada(t: Tablero, activa?: string | null): string {
  if (t.bases.predeterminada) return t.bases.predeterminada;
  if (activa) return activa;
  for (const capa of CAPAS_POR_BASE) {
    const claves = Object.keys(t[capa]);
    if (claves.length) return claves[0];
  }
  return Object.keys(t.bases.rotulos)[0] ?? BASE_SIN_ESTUDIO;
}

export function baseDePagina(t: Tablero, pagina: Pick<Pagina, "base_datos"> | null | undefined, activa?: string | null): string {
  return pagina?.base_datos ?? basePredeterminada(t, activa);
}

/** Las bases que compara un bloque, o vacío si no compara. */
export function basesComparadas(bloque: Pick<Bloque, "consulta">): BaseComparada[] {
  return bloque.consulta?.comparar_bases ?? [];
}

/** Base de un bloque. `null` si compara bases: no tiene una sola. */
export function baseDeBloque(
  t: Tablero,
  pagina: Pick<Pagina, "base_datos"> | null | undefined,
  bloque: Pick<Bloque, "consulta">,
  activa?: string | null,
): string | null {
  if (basesComparadas(bloque).length) return null;
  return bloque.consulta?.base_datos ?? baseDePagina(t, pagina, activa);
}

/**
 * Base con que se leen los rótulos y colores de un bloque: la suya o, si compara bases, la de su página
 * (cada parte trae además el rótulo de su base).
 */
export function baseDeLectura(
  t: Tablero,
  pagina: Pick<Pagina, "base_datos"> | null | undefined,
  bloque: Pick<Bloque, "consulta">,
  activa?: string | null,
): string {
  return baseDeBloque(t, pagina, bloque, activa) ?? baseDePagina(t, pagina, activa);
}

/**
 * Bases de los mapas de una página que no son la de la página. Cada mapa se dibuja con los contornos del
 * territorio de su base: un departamento se parte solo si en esa base alguna opción apunta a una provincia.
 */
export function basesDeLosMapas(t: Tablero, pagina: Pick<Pagina, "base_datos" | "bloques"> | null | undefined, activa?: string | null): string[] {
  if (!pagina) return [];
  const dePagina = baseDePagina(t, pagina, activa);
  const out = new Set<string>();
  for (const b of pagina.bloques) {
    if (b.tipo !== "mapa_cobertura" && b.tipo !== "mapa_resultado") continue;
    const base = baseDeLectura(t, pagina, b, activa);
    if (base !== dePagina) out.add(base);
  }
  return [...out].sort();
}

/** Base de la que es un filtro del lector: la de `cortes.origen` o la predeterminada. */
export function baseDelFiltro(t: Tablero, variable: string, activa?: string | null): string {
  return t.cortes.origen?.[variable] ?? basePredeterminada(t, activa);
}

const PALETAS_COMPARTIDAS = new WeakMap<Tablero["paletas"], Map<string, PaletasDeBase>>();

/**
 * Los colores con que se pinta una base: los suyos y, para cada lista que no tiene colores en ella, los que tiene
 * esa misma lista (mismo nombre) en otra base. Varias bases de un estudio (un público por base) comparten listas: la
 * misma escala no cambia de color de un bloque a otro porque el analista la pintó desde una sola base. Los colores
 * van por código de opción, así que una opción que la otra base no tiene se queda con el de partida.
 */
export function paletasDeLectura(t: Tablero, base: string): PaletasDeBase {
  const todas = t.paletas;
  let porBase = PALETAS_COMPARTIDAS.get(todas);
  if (!porBase) PALETAS_COMPARTIDAS.set(todas, (porBase = new Map()));
  const ya = porBase.get(base);
  if (ya) return ya;
  const propias = todas[base] ?? SIN_PALETAS;
  let out: PaletasDeBase = propias;
  for (const otra of Object.keys(todas).sort()) {
    if (otra === base) continue;
    for (const [lista, colores] of Object.entries(todas[otra] ?? {})) {
      if (lista in out || !Object.keys(colores).length) continue;
      if (out === propias) out = { ...propias };
      out[lista] = colores;
    }
  }
  porBase.set(base, out);
  return out;
}

/** Las capas de una base. Lo que la base no tiene llega vacío; nunca `undefined`. */
export function capasDe(t: Tablero, base: string): CapasDeBase {
  return {
    base_datos: base,
    rotulos: t.rotulos[base] ?? SIN_ROTULOS,
    excluidas: t.excluidas[base] ?? SIN_EXCLUIDAS,
    paletas: paletasDeLectura(t, base),
    agrupaciones: t.agrupaciones[base] ?? SIN_AGRUPACIONES,
    escalas: t.escalas[base] ?? SIN_ESCALAS,
    territorio: t.territorio[base] ?? null,
  };
}

/** Las capas de la base predeterminada: lo que lee una pantalla que no está en una página. */
export function capasPredeterminadas(t: Tablero, activa?: string | null): CapasDeBase {
  return capasDe(t, basePredeterminada(t, activa));
}

type ValorDeCapa = {
  rotulos: Record<string, string>;
  excluidas: string[];
  paletas: PaletasDeBase;
  agrupaciones: Record<string, Agrupacion[]>;
  escalas: Escalas;
  territorio: Territorio | null;
};

function capaVacia<K extends CapaPorBase>(capa: K, v: ValorDeCapa[K]): boolean {
  if (capa === "territorio") return v === null;
  if (capa === "escalas") {
    const e = v as Escalas;
    return !e.confirmadas.length && !e.descartadas.length;
  }
  if (capa === "excluidas") return !(v as string[]).length;
  return !Object.keys(v as Record<string, unknown>).length;
}

/**
 * El documento con una capa de una base cambiada. Una capa vacía se quita (el motor no la guarda). Si el
 * valor es el mismo objeto que ya tenía, devuelve el mismo documento.
 */
export function conCapa<K extends CapaPorBase>(t: Tablero, base: string, capa: K, valor: ValorDeCapa[K]): Tablero {
  const actual = (t[capa] as Record<string, unknown>)[base];
  if (actual === valor) return t;
  const siguiente = { ...(t[capa] as Record<string, unknown>) };
  if (capaVacia(capa, valor)) {
    if (!(base in siguiente)) return t;
    delete siguiente[base];
  } else siguiente[base] = valor;
  return { ...t, [capa]: siguiente } as Tablero;
}

/**
 * Bases que usa el documento, como `.tablero_bases_usadas`: la predeterminada, las de las páginas, las de
 * los bloques, las comparadas y las de los filtros. En ese orden y sin repetir.
 */
export function basesUsadas(t: Tablero, activa?: string | null): string[] {
  const out: string[] = [basePredeterminada(t, activa)];
  for (const p of t.paginas) {
    out.push(baseDePagina(t, p, activa));
    for (const b of p.bloques) {
      if (b.consulta?.base_datos) out.push(b.consulta.base_datos);
      for (const c of basesComparadas(b)) out.push(c.base_datos);
    }
  }
  out.push(...Object.values(t.cortes.origen ?? {}));
  return [...new Set(out.filter(Boolean))];
}

/** Nombre de una base cuando nadie le dio rótulo: sin guiones bajos y con mayúscula inicial en cada palabra. */
export function rotuloDeNombre(base: string): string {
  if (base.trim().toLowerCase() === BASE_SIN_ESTUDIO) return "Base";
  return base
    .trim()
    .replace(/_+/g, " ")
    .replace(/(^|\s)(\p{L})/gu, (_m, a: string, b: string) => `${a}${b.toUpperCase()}`);
}

/**
 * Rótulo visible de una base: el del tablero; si no, el que da el motor (Gráficos, Carga o el nombre); si
 * no, el nombre en formato de título. El nombre interno nunca se muestra tal cual.
 */
export function rotuloDeBase(t: Pick<Tablero, "bases"> | null, base: string, delMotor?: Readonly<Record<string, string>>): string {
  return t?.bases.rotulos[base] || delMotor?.[base] || rotuloDeNombre(base);
}

/** Fija la base predeterminada del tablero. */
export function fijarBase(t: Tablero, base: string): Tablero {
  if (t.bases.predeterminada === base) return t;
  return { ...t, bases: { ...t.bases, predeterminada: base } };
}

/** Cambia el rótulo de una base; vacío vuelve al del motor. */
export function rotularBase(t: Tablero, base: string, rotulo: string): Tablero {
  const limpio = rotulo.trim().slice(0, 80);
  if ((t.bases.rotulos[base] ?? "") === limpio) return t;
  const rotulos = { ...t.bases.rotulos };
  if (limpio) rotulos[base] = limpio;
  else delete rotulos[base];
  return { ...t, bases: { ...t.bases, rotulos } };
}

/** Base de una página: `null` vuelve a heredar la predeterminada. */
export function cambiarBaseDePagina(t: Tablero, paginaId: string, base: string | null, activa?: string | null): Tablero {
  const valor = base !== null && base === basePredeterminada(t, activa) && t.bases.predeterminada !== null ? null : base;
  let cambio = false;
  const paginas = t.paginas.map((p) => {
    if (p.id !== paginaId || p.base_datos === valor) return p;
    cambio = true;
    return { ...p, base_datos: valor };
  });
  return cambio ? { ...t, paginas } : t;
}

// --- Fuente por base ---------------------------------------------------------------------

/** La base de arriba de `GET /fuente`: la predeterminada del tablero o, sin fijar, la activa. */
export function baseDeLaFuente(fuente: Pick<FuenteDelTablero, "base" | "base_predeterminada">): string {
  return fuente.base_predeterminada || fuente.base || BASE_SIN_ESTUDIO;
}

/**
 * La fuente de una base con la forma de siempre (preguntas, casos y peso), para que la biblioteca, los
 * selectores y Datos lean la base que toca sin saber de `por_base`. `null`: la fuente todavía no trae esa
 * base (hay que pedirla con `?bases=`).
 */
export function fuenteDeBase(fuente: FuenteDelTablero | null, base: string): FuenteDelTablero | null {
  if (!fuente) return null;
  const propia = fuente.por_base[base];
  if (propia) {
    return { ...fuente, base, base_predeterminada: base, casos: propia.casos, ponderado: propia.ponderado, variables: propia.variables, avisos: propia.avisos };
  }
  return base === baseDeLaFuente(fuente) ? fuente : null;
}

/**
 * ¿El estudio tiene más de una base? Solo entonces la pantalla habla de bases. La tabla de un grupo que se repite
 * (la que declara su `madre`) no es otra base (ADR 0157).
 */
export function tieneVariasBases(fuente: Pick<FuenteDelTablero, "bases_estudio"> | null): boolean {
  return (fuente?.bases_estudio ?? []).filter((b) => !b.madre).length > 1;
}

/** Rótulo que el motor da a cada base del estudio (Gráficos, Carga o el nombre). */
export function rotulosDelMotor(fuente: Pick<FuenteDelTablero, "bases_estudio" | "por_base"> | null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const b of fuente?.bases_estudio ?? []) out[b.base_datos] = b.rotulo;
  for (const [base, f] of Object.entries(fuente?.por_base ?? {})) if (!(base in out)) out[base] = f.rotulo;
  return out;
}

// --- Atajos de lectura ---------------------------------------------------------------------

/** Rótulos de la base de un bloque (la suya o la de su página): con ellos se nombra su título y sus preguntas. */
export function rotulosDelBloque(
  t: Tablero,
  pagina: Pick<Pagina, "base_datos"> | null | undefined,
  bloque: Pick<Bloque, "consulta">,
  activa?: string | null,
): Record<string, string> {
  return capasDe(t, baseDeLectura(t, pagina, bloque, activa)).rotulos;
}

/** Rótulo que el tablero le puso a un filtro del lector, en la base de la que es el filtro. `null` si no tiene. */
export function rotuloPropioDelFiltro(t: Tablero, variable: string, activa?: string | null): string | null {
  return capasDe(t, baseDelFiltro(t, variable, activa)).rotulos[variable] ?? null;
}

/** Territorio de la base de una página. */
export function territorioDePagina(t: Tablero, pagina: Pick<Pagina, "base_datos"> | null | undefined, activa?: string | null): Territorio | null {
  return capasDe(t, baseDePagina(t, pagina, activa)).territorio;
}

/** ¿Alguna base del tablero declara territorio? */
export function tieneTerritorio(t: Tablero): boolean {
  return Object.keys(t.territorio).length > 0;
}
