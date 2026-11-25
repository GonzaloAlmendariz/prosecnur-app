/**
 * Lo que el paquete publicado trae calculado, para responder en la sala sin motor: qué estados de página y de gráficos
 * propios viajan (`indice.archivos`), qué comparaciones guardaron las escenas (`escena~<escena>.json`) y con qué grupos.
 *
 * Una sola regla para la app y el publicado: la escena se resuelve igual (`resolverEscena`) y aquí solo se pregunta si
 * cada grupo de cifras que pide está en el paquete. Nada se calcula ni se deriva: una cifra que no viaja no se ofrece, o
 * se ve apagada con su causa.
 *
 * Una comparación guardada sirve en otra escena solo si es la misma: el mismo bloque, la misma pregunta de comparar, la
 * misma parte y el mismo corte (contrato comparar-guardar-publicar, 3.3 y 5). Es la misma cifra con la misma base.
 *
 * Archivo puro: lo prueba `catalogoDelPaquete.test.ts`.
 */

import { baseDeLectura, capasDe } from "../features/dashboard/tablero/modelo/bases";
import { corteDelBloque } from "../features/dashboard/tablero/modelo/corteDeBloque";
import { escenaDelGuion } from "../features/dashboard/tablero/modelo/idDeEscenaViva";
import type { Bloque, Filtro, IndiceDelPaquete, Pagina, Tablero } from "../features/dashboard/tablero/modelo/tipos";
import type { GrupoEnumerado } from "../features/dashboard/tablero/bloques/comparado/porPartes";
import type { EscenaResuelta, GrupoDeCarga, OrigenDeLaParte } from "../features/dashboard/tablero/escenas/entradas";
import { FUERA_DEL_CORTE, type GruposDe } from "../features/dashboard/tablero/escenas/pedidoComparado";
import { deLaBase, recorridoDeGrupoPropio, type CategoriasDeComparar, type ComparacionPublicada } from "../features/dashboard/tablero/escenas/useCargasDeOrigen";
import { rutaDeComparacionesDeEscena, rutaDeEstado, rutaDeEstadoDeRecorrido } from "./origenPaquete";

/** Lo que cada escena guardó: sus comparaciones y los grupos de sus preguntas de comparar. `null`: no lo trae. */
export type ArchivoDeEscena = { comparaciones: readonly ComparacionPublicada[] | null; grupos: readonly CategoriasDeComparar[] | null };

export type CatalogoDelPaquete = {
  tablero: Tablero;
  recorrido: string;
  /** Rutas de los archivos que trae el paquete; `null` si no trae índice (un paquete de prueba): no se puede saber. */
  archivos: ReadonlySet<string> | null;
  /** Archivo de cada escena que lo trae, ya leído; las que faltan por leer no están. */
  escenas: Readonly<Record<string, ArchivoDeEscena>>;
  /** Todas las escenas que traen archivo ya se leyeron. */
  listo: boolean;
};

/** Por qué el paquete no trae lo que pide un paso: un filtro, una comparación o un gráfico. */
export type FaltaEnElPaquete = "filtro" | "comparar" | "grafico" | "cargando";

export const CAUSA_FILTRO_PUBLICADO = "Este filtro no viene en el tablero publicado.";
export const CAUSA_COMPARAR_PUBLICADO = "Esta comparación no viene en el tablero publicado.";
export const CAUSA_GRAFICO_PUBLICADO = "Este gráfico no viene en el tablero publicado con este filtro.";
export const CAUSA_TOTAL_PUBLICADO = "La comparación con el total no viene en el tablero publicado.";
export const CAUSA_GRUPO_PUBLICADO = "Este grupo no viene en el tablero publicado.";
export const CAUSA_GUARDAR_PUBLICADO = "El tablero publicado no guarda escenas.";
export const CAUSA_LEYENDO = "Las cifras del tablero todavía se están leyendo.";

export const causaDeLaFalta = (f: FaltaEnElPaquete): string =>
  f === "filtro" ? CAUSA_FILTRO_PUBLICADO : f === "comparar" ? CAUSA_COMPARAR_PUBLICADO : f === "grafico" ? CAUSA_GRAFICO_PUBLICADO : CAUSA_LEYENDO;

/** Las escenas del recorrido que traen su archivo de comparaciones, según el índice. */
export function escenasConArchivo(indice: IndiceDelPaquete | null, recorrido: string, escenas: readonly string[]): string[] {
  if (!indice) return [];
  const rutas = new Set(indice.archivos.map((a) => a.ruta));
  return escenas.filter((e) => rutas.has(rutaDeComparacionesDeEscena(recorrido, e)));
}

export function crearCatalogo(tablero: Tablero, recorrido: string, indice: IndiceDelPaquete | null, escenas: Readonly<Record<string, ArchivoDeEscena>>, esperadas: readonly string[]): CatalogoDelPaquete {
  return {
    tablero,
    recorrido,
    archivos: indice ? new Set(indice.archivos.map((a) => a.ruta)) : null,
    escenas,
    listo: esperadas.every((e) => e in escenas),
  };
}

const claveDe = (x: readonly Filtro[]) => [...x].map((f) => `${f.variable}=${f.codigo}`).sort().join("+");
const mismoCorte = (a: readonly Filtro[], b: readonly Filtro[]): boolean => claveDe(a) === claveDe(b);
const sinLa = (corte: readonly Filtro[], variable: string): Filtro[] => corte.filter((f) => f.variable !== variable);

/** Las escenas en el orden en que se buscan: la del guion primero (sin la marca de escena viva), después las demás. */
function enOrden(c: CatalogoDelPaquete, escena: string | undefined): string[] {
  const propia = escena ? escenaDelGuion(escena) : null;
  const todas = Object.keys(c.escenas);
  return propia && todas.includes(propia) ? [propia, ...todas.filter((e) => e !== propia)] : todas;
}

/**
 * La comparación guardada para una parte pedida con su corte, con la escena y el lado de donde sale; `null` si ninguna
 * escena la guardó. El corte se compara como lo hace el lector del paquete (`cargasDeComparacion`): un filtro sobre la
 * pregunta de comparar no cuenta.
 */
export function comparacionDelPaquete(c: CatalogoDelPaquete, o: OrigenDeLaParte, corte: readonly Filtro[]): { escena: string; lado: "a" | "b" | null } | null {
  let otroLado: { escena: string; lado: "a" | "b" | null } | null = null;
  for (const escena of enOrden(c, o.escena)) {
    for (const x of c.escenas[escena]?.comparaciones ?? []) {
      if (x.bloque !== o.bloque || x.comparar !== o.comparar || x.parte !== o.parte) continue;
      if (!mismoCorte(x.corte, corte) && !mismoCorte(sinLa(x.corte, o.comparar), sinLa(corte, o.comparar))) continue;
      if (x.lado === o.lado) return { escena, lado: x.lado };
      otroLado ??= { escena, lado: x.lado };
    }
  }
  return otroLado;
}

/** `gruposDe` sobre el paquete: los grupos de la pregunta en esa base y con ese corte, de la escena o de otra que los guardó. */
export function gruposDelCatalogo(c: CatalogoDelPaquete): GruposDe {
  return (variable, corte, base, escena) => {
    let deOtroCorte = false;
    for (const e of enOrden(c, escena)) {
      for (const g of c.escenas[e]?.grupos ?? []) {
        // Los grupos de otra base son otros casos (revisión metodológica, F6); un paquete anterior no trae la base.
        if (g.comparar !== variable || !deLaBase(g, base)) continue;
        if (mismoCorte(g.corte, corte)) return g.categorias as readonly GrupoEnumerado[];
        deOtroCorte = true;
      }
    }
    if (deOtroCorte) return FUERA_DEL_CORTE;
    return c.listo ? null : undefined;
  };
}

/**
 * Si un cruce se publicó en paneles (`true`) o por sustitución (`false`), en la escena o en otra; `undefined` si no se
 * sabe. Cuenta solo una comparación guardada con el mismo bloque, pregunta y corte que la que se pide (la misma que
 * leería `comparacionDelPaquete`), y del mismo lado si la hay: la de otro corte no dice cómo viaja esta.
 */
export function panelesDelCatalogo(c: CatalogoDelPaquete): (o: Omit<OrigenDeLaParte, "parte">, corte?: readonly Filtro[]) => boolean | undefined {
  return (o, corte) => {
    const sirve = (x: ComparacionPublicada) =>
      x.bloque === o.bloque && x.comparar === o.comparar && (corte === undefined || mismoCorte(x.corte, corte) || mismoCorte(sinLa(x.corte, o.comparar), sinLa(corte, o.comparar)));
    const via = (l: readonly ComparacionPublicada[]): boolean | undefined => (l.some((x) => x.via === "grupos") ? true : l.some((x) => x.via === "sustitucion") ? false : undefined);
    let deOtroLado: boolean | undefined;
    for (const e of enOrden(c, o.escena)) {
      const suyas = (c.escenas[e]?.comparaciones ?? []).filter(sirve);
      const delLado = via(suyas.filter((x) => x.lado === o.lado));
      if (delLado !== undefined) return delLado;
      deOtroLado ??= via(suyas);
    }
    return deOtroLado;
  };
}

/** El corte con que el lector del paquete lee un bloque de página o de los propios (`origenDelPaquete`). */
const corteDeLectura = (t: Tablero, pagina: Pagina, b: Bloque, filtro: readonly Filtro[]): Filtro[] =>
  corteDelBloque(b, pagina, filtro, capasDe(t, baseDeLectura(t, pagina, b)).territorio).aplica;

/** Los grupos con cada parte comparada apuntando a la escena que la guardó (la escena viva no tiene archivo propio). */
export function gruposConSuOrigen(c: CatalogoDelPaquete, grupos: readonly GrupoDeCarga[]): GrupoDeCarga[] {
  return grupos.map((g) => {
    if (!g.comparado || !g.partes) return g;
    const partes: Record<string, OrigenDeLaParte> = {};
    for (const [id, o] of Object.entries(g.partes)) {
      const b = g.pagina.bloques.find((x) => x.id === id);
      const hallada = b ? comparacionDelPaquete(c, o, corteDelBloque(b, g.pagina, g.filtro).aplica) : null;
      partes[id] = hallada ? { ...o, escena: hallada.escena, lado: hallada.lado } : o;
    }
    return { ...g, partes };
  });
}

/** Qué falta en el paquete para un grupo de cifras, o `null` si lo trae entero. */
export function faltaDelGrupo(c: CatalogoDelPaquete, g: GrupoDeCarga): FaltaEnElPaquete | null {
  const vars = c.tablero.cortes.variables;
  if (g.comparado) {
    if (!c.listo) return "cargando";
    for (const b of g.pagina.bloques) {
      const o = g.partes?.[b.id];
      if (!o || !comparacionDelPaquete(c, o, corteDelBloque(b, g.pagina, g.filtro).aplica)) return "comparar";
    }
    return null;
  }
  if (c.archivos === null) return null;
  const propio = recorridoDeGrupoPropio(g);
  for (const b of g.pagina.bloques) {
    const corte = b.consulta ? corteDeLectura(c.tablero, g.pagina, b, g.filtro) : [];
    const ruta = g.propio ? (propio === null ? null : rutaDeEstadoDeRecorrido(propio, corte, vars)) : rutaDeEstado(g.pagina.id, corte, vars);
    if (ruta === null || !c.archivos.has(ruta)) return corte.length ? "filtro" : "grafico";
  }
  return null;
}

/**
 * Lo que le falta al paquete para dibujar una escena resuelta, o `null` si lo trae todo. Un gráfico comparado que no
 * tiene sus grupos con este corte, o que el paquete no guardó con él, es una comparación que no viene.
 */
export function faltaDeLaEscena(c: CatalogoDelPaquete, r: Pick<EscenaResuelta, "grupos" | "entradas">): FaltaEnElPaquete | null {
  for (const x of r.entradas) {
    if (x.sinEsteCorte) return "comparar";
    if (x.esperaGrupos) return c.listo ? "comparar" : "cargando";
  }
  for (const g of r.grupos) {
    const f = faltaDelGrupo(c, g);
    if (f) return f;
  }
  return null;
}

