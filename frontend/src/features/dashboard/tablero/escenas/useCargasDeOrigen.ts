/**
 * Cifras de una escena leídas de un `OrigenDeResultados` (el paquete del tablero publicado). Aquí no se calcula nada.
 *
 * - Bloques de página: cada grupo se lee como una página con su filtro, del mismo archivo que leería el
 *   tablero con ese filtro (`useCargasDeOrigen` de `vista/PaginaRender`).
 * - Gráficos propios del recorrido: `datos/_recorridos/<recorrido>/<estado>.json`, con el estado del filtro de la
 *   escena; responden al filtro igual que un bloque de página (`resultadosDePropios`).
 * - Comparaciones ("comparar por"): lo que la escena dejó guardado en `escena~<escena>.json`
 *   (`comparacionesDeEscena`): cada parte por el bloque y el lado de su entrada, la pregunta y la parte (contrato
 *   comparar-guardar-publicar, 3.3); nunca se ofrece otra y nunca se dibuja la cifra de otro filtro. Los grupos de la
 *   pregunta de comparar salen del mismo archivo (`categorias_de_comparar`, `useGruposDeOrigen`).
 *
 * Lo que el origen no trae vuelve declarado, sin romper la escena: `no_publicado` si el paquete no trae ese gráfico y
 * "No disponible con este filtro" si lo trae pero no con el filtro pedido. Un origen sin esos dos métodos (el de
 * una página sola) deja los gráficos propios y las comparaciones como `no_publicado`.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { CargaDeBloque, FiltroActivo, OrigenDeResultados } from "../modelo/contratoVista";
import { claveDeCorte, corteDelBloque } from "../modelo/corteDeBloque";
import { filtrosDelLado } from "../modelo/maquetas";
import type { TarjetaDibujable } from "../modelo/tarjetaDeDiferencias";
import type { Bloque, Escena, Filtro, Pagina, Resultado, ResultadosPorBloque } from "../modelo/tipos";
import { useCargasDeOrigen } from "../vista/PaginaRender";
import type { GrupoEnumerado } from "../bloques/comparado/porPartes";
import { PAGINA_DE_PROPIOS, type GrupoDeCarga, type OpcionesDeEscena, type OrigenDeLaParte } from "./entradas";
import { FUERA_DEL_CORTE, type GruposDe } from "./pedidoComparado";
import { gruposFueraDelTope, MAX_GRUPOS_DE_CARGA, type CargaDeEscena, type CargasDeGrupos, type UsarCargasDeEscena } from "./fuente";

// --- Lo que el origen del paquete ofrece además de las páginas ----------------------------------------------

/** Gráficos propios en un estado: los resultados y, de los que no vienen, el corte con que se pidieron. */
export type PropiosLeidos = {
  resultados: ResultadosPorBloque;
  /** Bloque sin cifras en ese estado (archivo ausente o bloque omitido por el tope), con su corte. */
  faltan: ReadonlyMap<string, readonly Filtro[]>;
};

/** De qué vía sale una parte publicada; ausente en un paquete anterior, que solo publicaba el cruce. */
export type ViaPublicada = "cruce" | "grupos" | "items" | "sustitucion";

/** Una comparación guardada en el paquete (`escena~<escena>.json`): una parte de un gráfico comparado. */
export type ComparacionPublicada = {
  /** El bloque de la entrada, nunca el id de una parte. */
  bloque: string;
  lado: "a" | "b" | null;
  comparar: string;
  via: ViaPublicada;
  /** `null` en el cruce y la sustitución; el código del grupo; el id del ítem; `@<codigo>` en una fila mixta. */
  parte: string | null;
  corte: Filtro[];
  resultado: Resultado | null;
};

/** Los grupos de la pregunta de comparar con un corte, como los contó el motor al publicar (`categorias_de_comparar`). */
/**
 * Los grupos de una pregunta de comparar con un corte, en una base (`base_datos`, el código de la base). Un paquete
 * anterior no trae la base: se buscan sin ella.
 */
export type CategoriasDeComparar = { comparar: string; base_datos?: string | null; corte: Filtro[]; categorias: GrupoEnumerado[] };

/** ¿Los grupos guardados son de esta base? Sin la base de un lado (paquete anterior o pedido sin base), sí. */
export const deLaBase = (c: Pick<CategoriasDeComparar, "base_datos">, base: string | null | undefined): boolean => !c.base_datos || !base || c.base_datos === base;

export interface OrigenDeRecorridos {
  resultadosDePropios(recorrido: string, pagina: Pagina, filtro: FiltroActivo, senal?: AbortSignal): Promise<PropiosLeidos>;
  /** Las comparaciones de una escena; `null` si el paquete no trae su archivo. */
  comparacionesDeEscena(recorrido: string, escena: string, senal?: AbortSignal): Promise<readonly ComparacionPublicada[] | null>;
  /** La tarjeta de diferencias de una escena; `null` si el paquete no trae su archivo o no se puede leer. */
  diferenciasDeEscena(recorrido: string, escena: string): Promise<TarjetaDibujable | null>;
  /**
   * Los grupos de las preguntas de comparar de una escena; `null` si el paquete no trae su archivo o el archivo no los
   * trae (un paquete anterior o la protección estricta).
   */
  gruposDeEscena(recorrido: string, escena: string, senal?: AbortSignal): Promise<readonly CategoriasDeComparar[] | null>;
}

export type OrigenDeEscenas = OrigenDeResultados & Partial<OrigenDeRecorridos>;

// --- Piezas puras -------------------------------------------------------------------------------------------

const PREFIJO_DE_PROPIOS = `${PAGINA_DE_PROPIOS}:`;

/** Id del recorrido de un grupo de gráficos propios (su página es `_recorridos:<recorrido>`), o `null`. */
export function recorridoDeGrupoPropio(g: Pick<GrupoDeCarga, "propio" | "pagina">): string | null {
  return g.propio && g.pagina.id.startsWith(PREFIJO_DE_PROPIOS) ? g.pagina.id.slice(PREFIJO_DE_PROPIOS.length) : null;
}

/** Lo que se necesita de un recorrido para ubicar una comparación: la escena de cada paso. */
export type PasosConEscena = { pasos: readonly { escena?: Escena | null }[] };

/** El recorrido de las escenas que se dibujan: su id y la escena de cada paso. */
export type RecorridoDeEscenas = PasosConEscena & { id: string };

/** La escena y el lado de una comparación guardada que corresponde a este bloque con este filtro. */
export type UbicacionDeComparacion = { escena: string; lado: "a" | "b" | null; comparar: string };

/**
 * ¿Qué escena del recorrido pidió comparar este bloque con este filtro? El grupo no lleva la escena: se busca la que
 * compara por la misma pregunta, cita el bloque y declara el mismo filtro (el de la escena más el de la entrada).
 * Sin una así, el paquete no guardó esa combinación: `null`.
 */
export function ubicarComparacion(recorrido: PasosConEscena, filtro: readonly Filtro[], bloque: Pick<Bloque, "id" | "consulta">): UbicacionDeComparacion | null {
  const comparar = bloque.consulta?.cruce ?? null;
  if (comparar === null) return null;
  const clave = claveDeCorte(filtro);
  for (const paso of recorrido.pasos) {
    const escena = paso.escena;
    if (!escena || escena.estado.comparar !== comparar) continue;
    for (const e of escena.encuadre.bloques) {
      if (e.bloque !== bloque.id) continue;
      if (claveDeCorte(filtrosDelLado(escena.estado.filtro, e.filtro)) !== clave) continue;
      return { escena: escena.id, lado: e.lado, comparar };
    }
  }
  return null;
}

/** El resultado guardado para un bloque, lado, pregunta de comparar y parte; `undefined` si el archivo no lo trae. */
export function elegirComparacion(lista: readonly ComparacionPublicada[], u: UbicacionDeComparacion, bloque: string, parte: string | null = null): ComparacionPublicada | undefined {
  return lista.find((c) => c.bloque === bloque && c.lado === u.lado && c.comparar === u.comparar && c.parte === parte);
}

const NO_PUBLICADO: CargaDeEscena = { estado: "no_publicado" };
/** Lo que dice un bloque cuyo gráfico el paquete trae, pero no con el filtro pedido. */
export const SIN_ESTE_FILTRO: CargaDeEscena = { estado: "no_publicado", causa: "filtro" };

const PAGINA_VACIA: Pagina = { id: "", nombre: "", icono: "", base_datos: null, filtro: null, bloques: [] };
const SIN_FILTRO: Filtro[] = [];

/** Cargas de los bloques de un grupo de gráficos propios, según lo que el origen devolvió. */
export function cargasDePropios(pagina: Pagina, leidos: PropiosLeidos): Record<string, CargaDeEscena> {
  const out: Record<string, CargaDeEscena> = {};
  for (const b of pagina.bloques) {
    const corte = leidos.faltan.get(b.id);
    if (corte) out[b.id] = corte.length ? SIN_ESTE_FILTRO : NO_PUBLICADO;
    else out[b.id] = { estado: "listo", resultado: leidos.resultados[b.id] ?? null };
  }
  return out;
}

const mismoCorte = (a: readonly Filtro[], b: readonly Filtro[]): boolean => {
  const clave = (x: readonly Filtro[]) => [...x].map((f) => `${f.variable}=${f.codigo}`).sort().join("+");
  return clave(a) === clave(b);
};

/** Dónde buscar un bloque pedido: por su origen (contrato 3.3) o, en un grupo sin él, por la escena que lo compara. */
function ubicacionDe(grupo: Pick<GrupoDeCarga, "pagina" | "filtro" | "partes">, recorrido: PasosConEscena | null, b: Bloque): (UbicacionDeComparacion & { bloque: string; parte: string | null }) | null {
  const o: OrigenDeLaParte | undefined = grupo.partes?.[b.id];
  if (o) return { escena: o.escena, lado: o.lado, comparar: o.comparar, bloque: o.bloque, parte: o.parte };
  const u = recorrido ? ubicarComparacion(recorrido, grupo.filtro, b) : null;
  return u ? { ...u, bloque: b.id, parte: null } : null;
}

const sinLaDeComparar = (corte: readonly Filtro[], comparar: string): Filtro[] => corte.filter((f) => f.variable !== comparar);

/** Cargas de los bloques de un grupo de comparación a partir del archivo de su escena. */
export function cargasDeComparacion(grupo: Pick<GrupoDeCarga, "pagina" | "filtro" | "partes">, recorrido: PasosConEscena | null, leer: (escena: string) => readonly ComparacionPublicada[] | null | undefined): Record<string, CargaDeEscena> {
  const out: Record<string, CargaDeEscena> = {};
  for (const b of grupo.pagina.bloques) {
    const u = ubicacionDe(grupo, recorrido, b);
    // Una combinación que ninguna escena guardó (el lector cambió el filtro) no tiene cifras publicadas.
    if (!u) {
      out[b.id] = SIN_ESTE_FILTRO;
      continue;
    }
    const lista = leer(u.escena);
    if (lista === undefined) out[b.id] = { estado: "cargando" };
    else if (lista === null) out[b.id] = NO_PUBLICADO;
    else {
      const c = elegirComparacion(lista, u, u.bloque, u.parte);
      // La cifra guardada vale para el corte con que se calculó: si no es el que este grupo pide, no se muestra. El filtro
      // de un grupo (sobre la pregunta de comparar) no cuenta: el corte del lector nunca lo lleva.
      const pedido = corteDelBloque(b, grupo.pagina, grupo.filtro).aplica;
      const vale = c && (mismoCorte(c.corte, pedido) || mismoCorte(sinLaDeComparar(c.corte, u.comparar), sinLaDeComparar(pedido, u.comparar)));
      out[b.id] = c && vale ? { estado: "listo", resultado: c.resultado } : SIN_ESTE_FILTRO;
    }
  }
  return out;
}

// --- Hooks --------------------------------------------------------------------------------------------------

/** ¿El origen trae este grupo como bloques de página? Los propios y las comparaciones se leen aparte. */
export const grupoLegible = (g: GrupoDeCarga): boolean => !g.propio && !g.comparado;

function useGrupoEstable(grupo: GrupoDeCarga | undefined, legible: boolean): { pagina: Pagina; filtro: Filtro[] } {
  const elegido = grupo && legible ? grupo : undefined;
  const clave = elegido ? JSON.stringify([elegido.clave, elegido.pagina]) : "";
  const memo = useRef<{ clave: string; valor: { pagina: Pagina; filtro: Filtro[] } } | null>(null);
  if (!memo.current || memo.current.clave !== clave) {
    memo.current = { clave, valor: elegido ? { pagina: elegido.pagina, filtro: elegido.filtro } : { pagina: PAGINA_VACIA, filtro: SIN_FILTRO } };
  }
  return memo.current.valor;
}

type Lectura = { clave: string; cargas: Record<string, CargaDeEscena> };

/**
 * Lee un grupo de gráficos propios o de comparación. Mientras llega el estado nuevo, lo que ya se veía queda
 * atenuado (`esperando`); un error del origen es de ese grupo y no rompe los demás.
 */
function useGrupoDeRecorrido(origen: OrigenDeEscenas, recorrido: RecorridoDeEscenas | null, grupo: GrupoDeCarga | undefined): Record<string, CargaDeEscena> | null {
  const activo = grupo && (grupo.propio || grupo.comparado) ? grupo : undefined;
  const clave = activo ? JSON.stringify([activo.clave, activo.propio, activo.pagina, activo.partes ?? null, recorrido?.id ?? null]) : "";
  const vigente = useRef(activo);
  vigente.current = activo;
  const [lectura, setLectura] = useState<Lectura | null>(null);
  useEffect(() => {
    const g = vigente.current;
    if (!g) return undefined;
    const control = new AbortController();
    const poner = (cargas: Record<string, CargaDeEscena>) => {
      if (!control.signal.aborted) setLectura({ clave, cargas });
    };
    const fallar = (e: unknown) => {
      const mensaje = e instanceof Error && e.message ? e.message : "El origen de los datos no respondió.";
      poner(Object.fromEntries(g.pagina.bloques.map((b) => [b.id, { estado: "error", mensaje } satisfies CargaDeEscena])));
    };
    const todos = (c: CargaDeEscena) => Object.fromEntries(g.pagina.bloques.map((b) => [b.id, c]));
    if (g.propio) {
      const id = recorridoDeGrupoPropio(g);
      if (!origen.resultadosDePropios || id === null) {
        poner(todos(NO_PUBLICADO));
        return undefined;
      }
      origen
        .resultadosDePropios(id, g.pagina, g.filtro, control.signal)
        .then((leidos) => poner(cargasDePropios(g.pagina, leidos)))
        .catch(fallar);
      return () => control.abort();
    }
    if (!origen.comparacionesDeEscena || !recorrido) {
      poner(todos(NO_PUBLICADO));
      return undefined;
    }
    // Un archivo por escena que compara alguno de los bloques del grupo.
    const leer = origen.comparacionesDeEscena.bind(origen);
    const ubicadas = g.pagina.bloques.map((b) => ubicacionDe(g, recorrido, b));
    const escenas = [...new Set(ubicadas.flatMap((u) => (u ? [u.escena] : [])))];
    Promise.all(escenas.map(async (escena) => [escena, await leer(recorrido.id, escena, control.signal)] as const))
      .then((pares) => {
        const porEscena = new Map(pares);
        poner(cargasDeComparacion(g, recorrido, (escena) => porEscena.get(escena)));
      })
      .catch(fallar);
    return () => control.abort();
  }, [origen, recorrido, clave]);
  return useMemo(() => {
    if (!activo) return null;
    const previa = lectura && lectura.clave !== clave ? lectura.cargas : null;
    if (lectura && lectura.clave === clave) return lectura.cargas;
    // Sin la lectura de este estado todavía: lo que ya se veía queda atenuado y lo demás, cargando. Solo si es la misma
    // pregunta con los mismos grupos: los rótulos de una consulta con las cifras de otra serían otra cosa.
    return Object.fromEntries(
      activo.pagina.bloques.map((b): [string, CargaDeEscena] => {
        const c = previa?.[b.id];
        return [b.id, c && c.estado === "listo" && c.resultado && (c.resultado.cruce ?? null) === (b.consulta?.cruce ?? null) ? { ...c, esperando: true } : { estado: "cargando" }];
      }),
    );
    // `activo` cambia con `clave`: es lo que identifica el grupo.
  }, [lectura, clave]);
}

/** Una lectura por cada uno de los cuatro lugares de grupo (el máximo de una escena). */
function useGrupoDeEscena(origen: OrigenDeEscenas, recorrido: RecorridoDeEscenas | null, grupo: GrupoDeCarga | undefined): { paginas: Record<string, CargaDeBloque>; recorrido: Record<string, CargaDeEscena> | null } {
  const g = useGrupoEstable(grupo, !!grupo && grupoLegible(grupo));
  const paginas = useCargasDeOrigen(origen, g.pagina, g.filtro);
  const deRecorrido = useGrupoDeRecorrido(origen, recorrido, grupo);
  return { paginas, recorrido: deRecorrido };
}

/**
 * `recorrido` es el de las escenas que se dibujan: con él se sabe qué escena guardó cada comparación. Sin él, las
 * comparaciones quedan como `no_publicado`.
 */
export function crearUseCargasDeOrigen(origen: OrigenDeEscenas, recorrido: RecorridoDeEscenas | null = null): UsarCargasDeEscena {
  return function useCargasDelPaquete(grupos: readonly GrupoDeCarga[]): CargasDeGrupos {
    const c0 = useGrupoDeEscena(origen, recorrido, grupos[0]);
    const c1 = useGrupoDeEscena(origen, recorrido, grupos[1]);
    const c2 = useGrupoDeEscena(origen, recorrido, grupos[2]);
    const c3 = useGrupoDeEscena(origen, recorrido, grupos[3]);
    const firma = grupos.map((g) => [grupoLegible(g) ? "l" : "n", g.clave, g.pagina.bloques.map((b) => b.id).join("\t")].join("\u0001")).join("\n");
    return useMemo(() => {
      const porGrupo: Record<string, Record<string, CargaDeEscena>> = {};
      const leidas = [c0, c1, c2, c3];
      let calculando = false;
      for (const [i, linea] of firma.split("\n").entries()) {
        if (!linea || i >= MAX_GRUPOS_DE_CARGA) continue;
        const [legible, clave, ids] = linea.split("\u0001");
        const out: Record<string, CargaDeEscena> = {};
        for (const id of ids ? ids.split("\t") : []) {
          const c: CargaDeEscena | undefined = legible === "l" ? leidas[i].paginas[id] : leidas[i].recorrido?.[id];
          // Un bloque que el origen todavía no respondió sigue cargando.
          out[id] = c ?? { estado: "cargando" };
          if (!c || c.estado === "cargando" || (c.estado === "listo" && c.esperando)) calculando = true;
        }
        porGrupo[clave] = out;
      }
      Object.assign(porGrupo, gruposFueraDelTope(grupos));
      return { porGrupo, calculando };
    }, [firma, c0, c1, c2, c3]);
  };
}

// --- Los grupos de la pregunta de comparar en el paquete ------------------------------------------------------

/** Los grupos de una pregunta con un corte en las listas de una escena: `undefined` si no los trae con ese corte. */
export function gruposPublicados(lista: readonly CategoriasDeComparar[], variable: string, corte: readonly Filtro[], base: string | null = null): GrupoEnumerado[] | undefined {
  return lista.find((c) => c.comparar === variable && deLaBase(c, base) && mismoCorte(c.corte, corte))?.categorias;
}

type ArchivosDeGrupos = Readonly<Record<string, readonly CategoriasDeComparar[] | null>>;

/**
 * `gruposDe` del visor y la vía que publicó el motor para paneles o sustitución, del archivo de cada escena. Mientras se
 * lee, `undefined` (la entrada queda cargando). Con otro corte que el que guardó la escena, `FUERA_DEL_CORTE`: el gráfico
 * entero dice que no está disponible con ese filtro. Sin la lista (paquete anterior o protección estricta), `null`.
 */
export function useGruposDeOrigen(origen: OrigenDeEscenas, recorrido: RecorridoDeEscenas | null): Pick<OpcionesDeEscena, "gruposDe" | "panelesPublicados"> {
  const [leidos, setLeidos] = useState<{ grupos: ArchivosDeGrupos; partes: Readonly<Record<string, readonly ComparacionPublicada[] | null>> }>({ grupos: {}, partes: {} });
  const pedidas = useRef(new Set<string>());
  const vivo = useRef(true);
  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
    };
  }, []);
  const pedir = useCallback(
    (escena: string) => {
      if (!recorrido || pedidas.current.has(escena)) return;
      pedidas.current.add(escena);
      const grupos = origen.gruposDeEscena ? origen.gruposDeEscena(recorrido.id, escena).catch(() => null) : Promise.resolve(null);
      const partes = origen.comparacionesDeEscena ? origen.comparacionesDeEscena(recorrido.id, escena).catch(() => null) : Promise.resolve(null);
      void Promise.all([grupos, partes]).then(([g, p]) => {
        if (vivo.current) setLeidos((l) => ({ grupos: { ...l.grupos, [escena]: g }, partes: { ...l.partes, [escena]: p } }));
      });
    },
    [origen, recorrido],
  );
  const gruposDe = useCallback<GruposDe>(
    (variable, corte, base, escena) => {
      if (!escena) return null;
      if (!(escena in leidos.grupos)) {
        pedir(escena);
        return undefined;
      }
      const lista = leidos.grupos[escena];
      if (!lista) return null;
      return gruposPublicados(lista, variable, corte, base) ?? (lista.some((c) => c.comparar === variable && deLaBase(c, base)) ? FUERA_DEL_CORTE : null);
    },
    [leidos.grupos, pedir],
  );
  const panelesPublicados = useCallback(
    (o: Omit<OrigenDeLaParte, "parte">, corte?: readonly Filtro[]): boolean | undefined => {
      const lista = leidos.partes[o.escena];
      if (!lista) return undefined;
      // Solo la guardada con este corte dice cómo viaja (revisión metodológica, F7).
      const conCorte = (c: ComparacionPublicada) => corte === undefined || mismoCorte(c.corte, corte) || mismoCorte(sinLaDeComparar(c.corte, o.comparar), sinLaDeComparar(corte, o.comparar));
      const suyas = lista.filter((c) => c.bloque === o.bloque && c.lado === o.lado && c.comparar === o.comparar && conCorte(c));
      if (suyas.some((c) => c.via === "grupos")) return true;
      if (suyas.some((c) => c.via === "sustitucion")) return false;
      return undefined;
    },
    [leidos.partes],
  );
  return useMemo(() => ({ gruposDe, panelesPublicados }), [gruposDe, panelesPublicados]);
}
