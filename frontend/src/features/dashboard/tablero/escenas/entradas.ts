/**
 * Qué dibuja una escena y qué cifras pide (contrato de escenas, 1.3 a 1.7 y 4.1).
 *
 * - Cada entrada del encuadre se resuelve a su bloque: de una página o un gráfico propio del
 *   recorrido. El bloque que se pide al motor (`pedido`) y el que se dibuja (`vista`) pueden
 *   ser distintos sin pedir otra cifra: la forma de la entrada (cifra principal, tres cifras,
 *   burbujas) y el tramo de una escala solo eligen qué parte del resultado se ve.
 * - Filtro de cada entrada: el de la escena más el de la entrada, que reemplaza al de la escena
 *   en la misma pregunta (`filtrosDelLado`).
 * - "Comparar por": cada bloque comparable pasa a su consulta comparada (`consultaComparada.ts`),
 *   sin "comparar con el total" (dos "Total" con números distintos confundirían); los demás se
 *   dibujan sin comparar y la entrada lleva el motivo. Un bloque comparado pide además el gráfico
 *   sin comparar con el mismo filtro (`total`): es su Total y, si la forma que le toca todavía no
 *   se dibuja, lo que se ve (`vistaSinComparar`).
 * - Las cifras se piden por grupos de carga: un grupo es una página (o los gráficos propios)
 *   con un filtro. Quien alimenta la escena (la app con el motor, el visor con el paquete)
 *   resuelve cada grupo a su modo; aquí no se calcula ninguna cifra.
 *
 * Archivo puro: lo comparten la app y el visor publicado.
 */

import { GRUPO_POR_PARTES, cargaJunta, type CausaSinComparar, type ParteDelPedido, type PedidoPorPartes } from "../bloques/comparado/porPartes";
import { TIPOS_CIFRA_PRINCIPAL } from "../modelo/composiciones";
import { bloqueComparado, motivoDelPaqueteAnterior, type MotivoSinComparar } from "../modelo/consultaComparada";
import { claveDeCorte, corteDelBloque } from "../modelo/corteDeBloque";
import { eleccionDeLaEntrada, type EleccionDeForma } from "../vista/fichas/modeloDeForma";
import { MAX_GRUPOS_DE_CARGA, SIN_ESTE_CORTE, type CargaDeEscena, type CargasDeGrupos } from "./fuente";
import { filtroDeCarga, pedidoComparado, sinCompararConElTotal, type GruposDe, type ParteComparada } from "./pedidoComparado";
import { escenaDePaso, indiceDeEscenas } from "../modelo/escenas";
import { cifraPrincipalDe, conItems, filtrosDelLado, itemsDeTresCifras } from "../modelo/maquetas";
import type { Bloque, ElementoCifra, EntradaDeEncuadre, Escena, Filtro, GraficoPropio, Pagina, Recorrido, Tablero } from "../modelo/tipos";

/** Página que agrupa los gráficos propios de un recorrido al pedir sus cifras: no existe en el documento. */
export const PAGINA_DE_PROPIOS = "_recorridos";

/** Un grupo de carga: los bloques de una página (o los gráficos propios) que se piden con un mismo filtro. */
export type GrupoDeCarga = {
  clave: string;
  /** La página con solo los bloques que se piden; la de los gráficos propios no existe en el documento. */
  pagina: Pagina;
  filtro: Filtro[];
  /** Grupo de gráficos propios del recorrido. */
  propio: boolean;
  /** Grupo de consultas comparadas ("comparar por"). */
  comparado: boolean;
  /**
   * Comparado: de qué entrada y qué parte sale cada bloque pedido, por su id (contrato comparar-guardar-publicar, 3.3). El
   * visor busca con esto su resultado en `escena~<escena>.json`; el id de una parte (`b@codigo`) no basta.
   */
  partes?: Readonly<Record<string, OrigenDeLaParte>>;
};

/** De dónde sale un bloque pedido de un grupo comparado: la escena, el bloque y el lado de la entrada, y la parte. */
export type OrigenDeLaParte = { escena: string; bloque: string; lado: "a" | "b" | null; comparar: string; parte: string | null };

/** Dónde está la carga de un bloque: grupo e id. */
export type LugarDeCarga = { grupo: string; bloque: string };

export { filtroDeCarga } from "./pedidoComparado";

export type EntradaResuelta = {
  /** Clave estable en la escena: lado e id del bloque. La conserva el bloque al viajar a la escena siguiente. */
  clave: string;
  entrada: EntradaDeEncuadre;
  /** Página del bloque; `null` en un gráfico propio. */
  pagina: Pagina | null;
  /** El bloque tal como está en el documento; `null` si ya no existe. */
  original: Bloque | null;
  /** El bloque que se dibuja. */
  vista: Bloque | null;
  /** Filtro con que se leen sus cifras. */
  filtro: Filtro[];
  carga: LugarDeCarga | null;
  /** Se dibuja partido por la pregunta de "comparar por". */
  comparado: boolean;
  /** La escena compara y este bloque no se puede comparar: por qué. */
  sinComparar: MotivoSinComparar | null;
  /** Rango de preguntas de una escala (tramo): solo esas partes del resultado se dibujan. */
  tramo: [number, number] | null;
  /** Comparado: dónde está el gráfico sin comparar con el mismo filtro (el Total de los grupos). */
  total?: LugarDeCarga | null;
  /** Comparado: el bloque sin comparar, tal como se dibujaría sin "Comparar por". */
  vistaSinComparar?: Bloque | null;
  /** Comparado en vivo con las cifras pedidas por partes (grupo por grupo, por ítem o por mapa): qué se pidió. */
  porPartes?: PedidoPorPartes | null;
  /** Un cruce o un mapa de calor partido por la pregunta de comparar en lugar de la suya (`antes`). */
  sustituida?: { antes: string; ahora: string } | null;
  /** La escena compara y este gráfico, que en vivo se compara, aquí no puede: por qué. */
  causaSinComparar?: CausaSinComparar | null;
  /** La forma y los grupos de este gráfico comparado: los elegidos en vivo o, sin ellos, los guardados en la entrada. */
  eleccion?: EleccionDeForma | null;
  /**
   * Comparado por el cruce: los grupos que se comparan, elegidos con los casos de la pregunta de comparar contados con el
   * corte del bloque (los mismos 12 que en las otras vías, M9). `null` en protección estricta: elige el cruce.
   */
  elegidos?: readonly string[] | null;
  /** Comparado: faltan los grupos de la pregunta de comparar con este corte; la entrada queda cargando. */
  esperaGrupos?: boolean;
  /** Comparado: el origen no trae esta comparación con este corte (otro filtro que el de la escena guardada). */
  sinEsteCorte?: boolean;
};

/**
 * Lo que quien monta la escena sabe al resolverla: los grupos de cada pregunta con un corte (la app, de `GET /fuente`; el
 * visor, de `categorias_de_comparar`) y, por la clave de cada entrada, la forma y los grupos que eligió el lector en vivo
 * (solo valen con la misma pregunta de comparar; sin ellos, los guardados en la entrada).
 *
 * `reglaAnterior`: el visor con un paquete armado antes de la tanda 8, que no trae las partes ni los grupos de las vías
 * nuevas; se dibuja como se dibujaba (`motivoDelPaqueteAnterior`).
 */
export type OpcionesDeEscena = {
  gruposDe?: GruposDe;
  elecciones?: Readonly<Record<string, EleccionDeForma>>;
  reglaAnterior?: boolean;
  /**
   * El visor: si un cruce o un mapa de calor se publicó en paneles (`true`) o por sustitución (`false`), como lo decidió
   * el motor al armar el paquete con sus segmentos; `undefined` si no se sabe y se decide aquí.
   */
  panelesPublicados?: (o: Omit<OrigenDeLaParte, "parte">, corte?: readonly Filtro[]) => boolean | undefined;
};

export type CifraResuelta = { elemento: ElementoCifra; entrada: EntradaResuelta | null; bloque: Bloque | null; carga: LugarDeCarga | null };

export type EscenaResuelta = {
  escena: Escena;
  entradas: EntradaResuelta[];
  /** Bloques de la página que la composición `pagina` muestra además de los listados (atenuados). */
  restoDePagina: EntradaResuelta[];
  cifras: CifraResuelta[];
  grupos: GrupoDeCarga[];
};

/** Un gráfico propio como bloque (sin lugar en una página). */
export function bloqueDeGrafico(g: GraficoPropio): Bloque {
  return { id: g.id, tipo: g.tipo, posicion: { col: 0, fila: 0, ancho: 6, alto: 4 }, consulta: g.consulta, aspecto: g.aspecto, interaccion: g.interaccion, animacion: {} };
}

export const claveDeEntrada = (e: Pick<EntradaDeEncuadre, "bloque" | "lado">): string => `${e.lado ?? "u"}~${e.bloque}`;

/**
 * Una entrada de la escena viva (`escenaDelPaso.ts`). `sinComparar`: en "Mismo gráfico comparado" el original se dibuja
 * sin comparar junto a su gemelo comparado. Solo existe en vivo: el documento no lo guarda (`guardarPaso.ts`).
 */
export type EntradaDelPaso = EntradaDeEncuadre & { sinComparar?: boolean };

/** ¿La entrada se dibuja sin comparar aunque la escena compare? */
export const quedaSinComparar = (e: EntradaDelPaso): boolean => e.sinComparar === true;

const incluye = (lista: readonly string[], v: string): boolean => lista.includes(v);

/** El bloque que se dibuja para una entrada según su forma (se elige qué parte del resultado se ve). */
function vistaDeForma(b: Bloque, e: EntradaDeEncuadre): Bloque {
  if (e.forma === "cifra") {
    if (b.tipo === "fila_cifras") {
      const item = b.consulta?.items.find((it) => it.id === e.item) ?? b.consulta?.items[0];
      return conItems(b, item ? [item.id] : []);
    }
    if (b.tipo === "hallazgo" || (incluye(TIPOS_CIFRA_PRINCIPAL, b.tipo) && (b.consulta?.variables.length ?? 0) === 1 && b.consulta?.cruce === null)) return cifraPrincipalDe(b);
    return b;
  }
  if (e.forma === "cifras" && b.tipo === "fila_cifras") return conItems(b, itemsDeTresCifras(b));
  if (e.forma === "burbujas") return { ...b, aspecto: { ...b.aspecto, modo_mapa: "burbujas" } };
  if (e.tramo && b.tipo === "escala" && b.consulta) {
    const [desde, hasta] = e.tramo;
    return { ...b, consulta: { ...b.consulta, variables: b.consulta.variables.slice(desde, hasta) } };
  }
  return b;
}

type Ubicado = { bloque: Bloque; pagina: Pagina | null };

function ubicar(tablero: Tablero, recorrido: Pick<Recorrido, "graficos">, id: string): Ubicado | null {
  for (const p of tablero.paginas) {
    const b = p.bloques.find((x) => x.id === id);
    if (b) return { bloque: b, pagina: p };
  }
  const g = recorrido.graficos.find((x) => x.id === id);
  return g ? { bloque: bloqueDeGrafico(g), pagina: null } : null;
}

/** Reúne los pedidos por página y filtro. */
class Grupos {
  private porClave = new Map<string, GrupoDeCarga>();
  constructor(private recorrido: string) {}
  claveDe(pagina: Pagina | null, filtroDeLaEntrada: Filtro[], bloque: Bloque, comparado: boolean): string {
    return `${pagina === null ? PAGINA_DE_PROPIOS : pagina.id}|${comparado ? "c" : "s"}|${claveDeCorte(filtroDeCarga(bloque, filtroDeLaEntrada))}`;
  }
  cuantos(): number {
    return this.porClave.size;
  }
  tiene(clave: string): boolean {
    return this.porClave.has(clave);
  }
  agregar(pagina: Pagina | null, filtroDeLaEntrada: Filtro[], bloque: Bloque, comparado: boolean, origen?: OrigenDeLaParte): LugarDeCarga {
    const filtro = filtroDeCarga(bloque, filtroDeLaEntrada);
    const propio = pagina === null;
    const clave = this.claveDe(pagina, filtroDeLaEntrada, bloque, comparado);
    let g = this.porClave.get(clave);
    if (!g) {
      const base: Pagina = pagina ?? { id: `${PAGINA_DE_PROPIOS}:${this.recorrido}`, nombre: "", icono: "", base_datos: null, filtro: null, bloques: [] };
      g = { clave, pagina: { ...base, bloques: [] }, filtro: filtro.map((f) => ({ ...f })), propio, comparado };
      this.porClave.set(clave, g);
    }
    if (!g.pagina.bloques.some((b) => b.id === bloque.id)) g.pagina.bloques.push(bloque);
    if (origen) g.partes = { ...g.partes, [bloque.id]: origen };
    return { grupo: clave, bloque: bloque.id };
  }
  lista(): GrupoDeCarga[] {
    return [...this.porClave.values()];
  }
}

/** Orden en que se reparten las entradas: el principal primero; en una comparación, el lado a primero. */
export function ordenDeEntradas(escena: Escena): EntradaDeEncuadre[] {
  const lista = [...escena.encuadre.bloques];
  if (escena.composicion === "comparacion") return lista.sort((a, b) => (a.lado === "b" ? 1 : 0) - (b.lado === "b" ? 1 : 0));
  const principal = escena.encuadre.principal;
  const i = principal ? lista.findIndex((e) => e.bloque === principal) : -1;
  if (i > 0) lista.unshift(...lista.splice(i, 1));
  return lista;
}

type MapaPorPedir = { x: EntradaResuelta; partes: ParteComparada[] };

/**
 * Lo que dibuja una escena y los grupos de cifras que pide. Una sola regla para comparar, en vivo, en el guion, en Armar
 * y en el tablero publicado (`pedidoComparado.ts`): solo cambia de dónde salen los grupos y las cifras (`opciones`). Lo
 * que no sale de un cruce se pide por partes (`porPartes.ts`).
 */
export function resolverEscena(tablero: Tablero, recorrido: Pick<Recorrido, "id" | "graficos">, escena: Escena, opcionesDe: boolean | OpcionesDeEscena = {}): EscenaResuelta {
  const grupos = new Grupos(recorrido.id);
  const comparar = escena.estado.comparar;
  const opciones: OpcionesDeEscena = typeof opcionesDe === "object" ? opcionesDe : {};
  const mapas: MapaPorPedir[] = [];
  const resolver = (e: EntradaDeEncuadre, atenuada = false): EntradaResuelta => {
    const u = ubicar(tablero, recorrido, e.bloque);
    const filtro = filtrosDelLado(escena.estado.filtro, e.filtro);
    const clave = claveDeEntrada(e);
    // La elección en vivo se superpone a la guardada en la entrada; una de otra pregunta no vale.
    const viva = comparar ? opciones.elecciones?.[clave] : undefined;
    const vigente = viva && viva.variable === comparar ? viva : eleccionDeLaEntrada(e, comparar);
    const eleccion = vigente && (vigente.forma || vigente.grupos) ? vigente : null;
    const base = { clave, entrada: e, filtro, tramo: e.tramo, ...(eleccion ? { eleccion } : {}) };
    if (!u) return { ...base, pagina: null, original: null, vista: null, carga: null, comparado: false, sinComparar: null };
    const sinComparar = (motivo: MotivoSinComparar | null): EntradaResuelta => {
      const tieneDatos = u.bloque.consulta !== null || u.bloque.tipo === "ficha_tecnica";
      return { ...base, pagina: u.pagina, original: u.bloque, vista: vistaDeForma(u.bloque, e), carga: tieneDatos ? grupos.agregar(u.pagina, filtro, u.bloque, false) : null, comparado: false, sinComparar: motivo };
    };
    if (!comparar || quedaSinComparar(e)) return sinComparar(null);
    const origen = (parte: string | null): OrigenDeLaParte => ({ escena: escena.id, bloque: u.bloque.id, lado: e.lado, comparar, parte });
    const porElCruce = (elegidos: readonly string[] | null): EntradaResuelta => {
      const comparado = sinCompararConElTotal(bloqueComparado(u.bloque, comparar));
      return { ...base, pagina: u.pagina, original: u.bloque, vista: comparado, carga: grupos.agregar(u.pagina, filtro, comparado, true, origen(null)), comparado: true, sinComparar: null, vistaSinComparar: vistaDeForma(u.bloque, e), elegidos };
    };
    // Un paquete anterior a la tanda 8: la regla de entonces, solo por el cruce.
    if (opciones.reglaAnterior) {
      const motivo = motivoDelPaqueteAnterior(u.bloque);
      return motivo === null ? porElCruce(null) : sinComparar(motivo);
    }
    const gruposDe = opciones.gruposDe;
    const p = pedidoComparado({
      tablero,
      pagina: u.pagina,
      bloque: u.bloque,
      comparar,
      filtro,
      gruposDe: gruposDe ? (v, corte, b) => gruposDe(v, corte, b, escena.id) : undefined,
      pedidos: eleccion?.grupos ?? null,
      paneles: opciones.panelesPublicados?.({ escena: escena.id, bloque: u.bloque.id, lado: e.lado, comparar }, corteDelBloque(u.bloque, u.pagina, filtro).aplica),
    });
    if (p.estado === "sin_comparar") return sinComparar(p.motivo);
    // Un bloque atenuado de la vista general no se dibuja: lo que se pide por partes no se pide para él.
    if (atenuada) return p.via === "cruce" ? porElCruce(null) : sinComparar(null);
    if (p.estado === "causa") return { ...sinComparar(null), causaSinComparar: p.causa };
    const comun = { ...base, pagina: u.pagina, original: u.bloque, comparado: true, sinComparar: null, vistaSinComparar: vistaDeForma(u.bloque, e) } as const;
    const junta: LugarDeCarga = { grupo: GRUPO_POR_PARTES, bloque: clave };
    if (p.estado === "esperando" || p.estado === "sin_este_corte") {
      return { ...comun, vista: sinCompararConElTotal(u.bloque), carga: junta, ...(p.estado === "esperando" ? { esperaGrupos: true } : { sinEsteCorte: true }) };
    }
    if (p.via === "cruce") return porElCruce(p.grupos ? p.grupos.elegidos.map((g) => g.codigo) : null);
    if (p.sustituida) {
      const sustituido = p.partes[0]?.bloque ?? u.bloque;
      return { ...comun, vista: sustituido, carga: grupos.agregar(u.pagina, filtro, sustituido, true, origen(null)), sustituida: p.sustituida };
    }
    const g = p.grupos;
    const pedido = (via: PedidoPorPartes["via"], partes: ParteDelPedido[]): PedidoPorPartes => ({
      via,
      comparar,
      partes,
      sinCasos: g?.sinCasos ?? [],
      fuera: g ? g.conCasos - g.elegidos.length : 0,
      conCasos: g?.conCasos ?? 0,
      todos: g?.todos ?? [],
      ...(p.itemsPorGrupo ? { itemsPorGrupo: p.itemsPorGrupo } : {}),
    });
    const vista = sinCompararConElTotal(u.bloque);
    if (p.via === "mapas") {
      // M: el mapa o las áreas por id con el grupo como filtro declarado; se piden al final, si caben en el tope.
      const x: EntradaResuelta = { ...comun, vista, carga: junta, porPartes: pedido("mapas", []) };
      mapas.push({ x, partes: p.partes });
      return x;
    }
    // F y por ítem (también los paneles): cada parte en el grupo de carga de los comparados (un solo pedido).
    const partes = p.partes.flatMap((x) => (x.bloque ? [{ clave: x.clave, etiqueta: x.etiqueta, lugar: grupos.agregar(u.pagina, filtro, x.bloque, true, origen(x.parte)) }] : []));
    return { ...comun, vista, carga: junta, porPartes: pedido(p.via === "items" ? "items" : "grupos", partes) };
  };
  const entradas = escena.clase ? [] : ordenDeEntradas(escena).map((x) => resolver(x));

  // La vista general de la página muestra también los bloques que no lista, atenuados.
  let restoDePagina: EntradaResuelta[] = [];
  if (!escena.clase && escena.composicion === "pagina" && escena.encuadre.pagina) {
    const pagina = tablero.paginas.find((p) => p.id === escena.encuadre.pagina);
    const listados = new Set(escena.encuadre.bloques.map((e) => e.bloque));
    restoDePagina = (pagina?.bloques ?? [])
      .filter((b) => !listados.has(b.id))
      .map((b) => resolver({ bloque: b.id, lado: null, filtro: [], forma: null, item: null, tramo: null, comparar_forma: null, comparar_grupos: null }, true));
  }

  // La cifra destacada se lee con el filtro de la escena y sin la comparación (1.5).
  const cifras = escena.clase
    ? []
    : escena.elementos.flatMap((el): CifraResuelta[] => {
        if (el.tipo !== "cifra") return [];
        const entrada = entradas.find((x) => x.entrada.bloque === el.bloque && (escena.composicion === "comparacion" ? x.entrada.lado === el.lado : true)) ?? null;
        if (!entrada?.original) return [{ elemento: el, entrada, bloque: null, carga: null }];
        const original = entrada.original;
        const bloque: Bloque = original.tipo === "fila_cifras" && el.item
          ? conItems(original, [el.item])
          : { ...cifraPrincipalDe(original), aspecto: { ...cifraPrincipalDe(original).aspecto, ...(el.codigo !== null ? { codigo: el.codigo } : {}) } };
        const carga = original.consulta ? grupos.agregar(entrada.pagina, entrada.filtro, original, false) : null;
        return [{ elemento: el, entrada, bloque, carga }];
      });

  // El Total de cada gráfico comparado: el mismo gráfico sin comparar y con su filtro. Se pide al final, para que no
  // desplace a los grupos de siempre si la escena llega al tope de grupos.
  for (const x of entradas) {
    if (x.comparado && x.original?.consulta && !x.sustituida) x.total = grupos.agregar(x.pagina, x.filtro, x.original, false);
  }

  // Los mapas por grupo, uno por grupo de carga, si caben en el tope de grupos de la escena; si no, sin comparar.
  for (const m of mapas) {
    const original = m.x.original;
    if (!original) continue;
    const nuevas = new Set(m.partes.map((g) => grupos.claveDe(m.x.pagina, g.corte ?? [], original, false)).filter((k) => !grupos.tiene(k)));
    const libres = MAX_GRUPOS_DE_CARGA - grupos.cuantos();
    if (nuevas.size > libres) {
      Object.assign(m.x, { comparado: false, vista: m.x.vistaSinComparar ?? original, carga: m.x.total ?? grupos.agregar(m.x.pagina, m.x.filtro, original, false), porPartes: null, total: null, causaSinComparar: { tipo: "mapa_tope", maximo: Math.max(0, libres) } });
      continue;
    }
    const partes = m.partes.map((g) => ({ clave: g.clave, etiqueta: g.etiqueta, lugar: grupos.agregar(m.x.pagina, g.corte ?? [], original, false) }));
    if (m.x.porPartes) m.x.porPartes = { ...m.x.porPartes, partes };
  }

  return { escena, entradas, restoDePagina, cifras, grupos: grupos.lista() };
}

/**
 * Las cargas de la escena con las de cada gráfico pedido por partes ya juntas en su lugar (`GRUPO_POR_PARTES`): quien
 * lee la carga de una entrada (el dibujo, la readiness, la respuesta en vivo) la encuentra como la de cualquier otra.
 */
export function conCargasPorPartes(r: Pick<EscenaResuelta, "entradas" | "restoDePagina">, porGrupo: CargasDeGrupos["porGrupo"]): CargasDeGrupos["porGrupo"] {
  const juntas: Record<string, CargaDeEscena> = {};
  for (const x of [...r.entradas, ...r.restoDePagina]) {
    if (x.carga?.grupo !== GRUPO_POR_PARTES) continue;
    // Sin los grupos todavía, cargando; con otro corte que el guardado, el gráfico entero dice que no está (el Total también).
    if (x.esperaGrupos || x.sinEsteCorte) {
      juntas[x.carga.bloque] = x.sinEsteCorte ? SIN_ESTE_CORTE : { estado: "cargando" };
      continue;
    }
    if (!x.porPartes) continue;
    const total = x.total ? porGrupo[x.total.grupo]?.[x.total.bloque] : undefined;
    const baseDelTotal = total?.estado === "listo" ? (total.resultado?.base ?? null) : null;
    juntas[x.carga.bloque] = cargaJunta(x.porPartes.partes.map((p) => ({ clave: p.clave, carga: porGrupo[p.lugar.grupo]?.[p.lugar.bloque] })), baseDelTotal);
  }
  return Object.keys(juntas).length ? { ...porGrupo, [GRUPO_POR_PARTES]: juntas } : porGrupo;
}

/** Las escenas de un recorrido: la que guarda el motor o, en un paso que se editó sin guardar, la que se guardaría. */
export function escenasDelRecorrido(tablero: Tablero, recorrido: Recorrido): Escena[] {
  const indice = indiceDeEscenas(tablero.paginas, [recorrido]);
  const paginas = new Set(tablero.paginas.map((p) => p.id));
  return recorrido.pasos.map((p) => escenaDePaso(p, { indice, paginas, recorrido: recorrido.id }));
}
