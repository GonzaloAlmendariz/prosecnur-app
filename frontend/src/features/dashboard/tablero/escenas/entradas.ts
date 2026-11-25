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

import { GRUPO_POR_PARTES, claveDeGrupoEnFila, gruposQueSePiden, idDelGrupo, idDelItem, cargaJunta, type CausaSinComparar, type GrupoEnumerado, type ParteDelPedido, type PedidoPorPartes } from "../bloques/comparado/porPartes";
import { TIPOS_CIFRA_PRINCIPAL } from "../modelo/composiciones";
import { bloqueComparado, consultaDelGrupo, consultaDelItem, consultaSustituida, itemPorCruce, motivoSinComparar, motivoSinCompararEnVivo, viaEnVivo, type MotivoSinComparar } from "../modelo/consultaComparada";
import { claveDeCorte, corteDelBloque, fijosDe, TOPE_DE_FILTROS, variablesPropias } from "../modelo/corteDeBloque";
import { automatica, LUGARES } from "./formaComparada";
import type { EleccionDeForma } from "../vista/fichas/modeloDeForma";
import { MAX_GRUPOS_DE_CARGA, type CargaDeEscena, type CargasDeGrupos } from "./fuente";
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
};

/** Dónde está la carga de un bloque: grupo e id. */
export type LugarDeCarga = { grupo: string; bloque: string };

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
  /** Responder en vivo: la forma y los grupos que eligió el lector para este gráfico comparado ("Ver como"). */
  eleccion?: EleccionDeForma | null;
};

/**
 * Lo que la app sabe al resolver una escena en vivo: los grupos que el motor enumera para cada pregunta y, por la clave
 * de cada entrada, la forma y los grupos que eligió el lector (solo valen con la misma pregunta de comparar).
 */
export type OpcionesEnVivo = { gruposDe?: (variable: string) => readonly GrupoEnumerado[] | null; elecciones?: Readonly<Record<string, EleccionDeForma>> };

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

const incluye = (lista: readonly string[], v: string): boolean => lista.includes(v);

/** "Comparar con el total" se apaga al comparar: el Total del comparado es el gráfico sin comparar. */
function sinCompararConElTotal(b: Bloque): Bloque {
  return b.consulta?.comparar_total ? { ...b, consulta: { ...b.consulta, comparar_total: false } } : b;
}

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

/**
 * El filtro con que se piden las cifras de un bloque: sin los filtros sobre su propia pregunta (o su segmento), que no
 * lo parten (`corteDelBloque`, `propios`: el bloque muestra el total y marca la opción). Así un clic en una opción no
 * vuelve a pedir las cifras del gráfico pulsado, que ya están en pantalla. Solo con hasta dos filtros: con más, el
 * corte lee los dos primeros y quitar uno cambiaría cuáles se aplican.
 */
export function filtroDeCarga(bloque: Bloque, filtro: readonly Filtro[]): Filtro[] {
  if (!filtro.length || filtro.length > TOPE_DE_FILTROS) return [...filtro];
  const propias = variablesPropias(bloque);
  return filtro.filter((f) => !propias.has(f.variable));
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
  agregar(pagina: Pagina | null, filtroDeLaEntrada: Filtro[], bloque: Bloque, comparado: boolean): LugarDeCarga {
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

/**
 * Lo que dibuja una escena y los grupos de cifras que pide. `enVivo`: las cifras las pide la app al motor; entonces
 * también se comparan la batería, el radar y la tabla de varias preguntas (`motivoSinCompararEnVivo`). Sin él (el
 * tablero publicado), la regla guardada, igual a la de R.
 */
/**
 * ¿El pedido de `bloque` con `filtro` lleva todos sus filtros? Con uno de más, el corte dejaría uno fuera sin decirlo
 * (un bloque partido admite un solo filtro además de su segmento; un filtro fijo cuenta).
 */
function cabeElPedido(bloque: Bloque, pagina: Pagina | null, filtro: readonly Filtro[]): boolean {
  const lector = filtroDeCarga(bloque, filtro);
  if (lector.length > TOPE_DE_FILTROS) return false;
  const c = corteDelBloque(bloque, pagina, lector);
  return !c.ignorados.some((f) => f.causa === "tope") && fijosDe(bloque, pagina).every((f) => c.aplica.some((a) => a.variable === f.variable));
}

/** ¿El motor acepta pedir un bloque por id con este filtro? Cada pregunta declarada y, con dos, cruzar dos. */
function corteDeclarado(tablero: Tablero, filtro: readonly Filtro[]): boolean {
  const cortes = tablero.cortes;
  const variables = [...new Set(filtro.map((f) => f.variable))];
  return !!cortes && variables.every((v) => cortes.variables.includes(v)) && (variables.length < 2 || cortes.cruzar_dos);
}

type MapaPorPedir = { x: EntradaResuelta; elegidos: { codigo: string; etiqueta: string }[]; filtros: (codigo: string) => Filtro[] };

/**
 * Lo que dibuja una escena y los grupos de cifras que pide. `enVivo`: las cifras las pide la app al motor; entonces
 * también se comparan los gráficos de `motivoSinCompararEnVivo`, y los que no salen de un cruce se piden por partes
 * (`porPartes.ts`) con los grupos que enumera el motor (`OpcionesEnVivo.gruposDe`). Sin él (el tablero publicado), la
 * regla guardada, igual a la de R.
 */
export function resolverEscena(tablero: Tablero, recorrido: Pick<Recorrido, "id" | "graficos">, escena: Escena, enVivo: boolean | OpcionesEnVivo = false): EscenaResuelta {
  const grupos = new Grupos(recorrido.id);
  const comparar = escena.estado.comparar;
  const opciones: OpcionesEnVivo = typeof enVivo === "object" ? enVivo : {};
  const motivoDe = enVivo ? motivoSinCompararEnVivo : motivoSinComparar;
  const mapas: MapaPorPedir[] = [];
  const resolver = (e: EntradaDeEncuadre, atenuada = false): EntradaResuelta => {
    const u = ubicar(tablero, recorrido, e.bloque);
    const filtro = filtrosDelLado(escena.estado.filtro, e.filtro);
    const clave = claveDeEntrada(e);
    const propia = comparar ? opciones.elecciones?.[clave] : undefined;
    const eleccion = propia && propia.variable === comparar ? propia : null;
    const base = { clave, entrada: e, filtro, tramo: e.tramo, ...(eleccion ? { eleccion } : {}) };
    if (!u) return { ...base, pagina: null, original: null, vista: null, carga: null, comparado: false, sinComparar: null };
    const motivo = comparar ? motivoDe(u.bloque) : null;
    const via = comparar && motivo === null && enVivo ? viaEnVivo(u.bloque) : "cruce";
    // Un bloque atenuado de la vista general no se dibuja: lo que se pide por partes no se pide para él.
    if (comparar && motivo === null && via !== "cruce" && via !== null && atenuada) return { ...base, pagina: u.pagina, original: u.bloque, vista: vistaDeForma(u.bloque, e), carga: grupos.agregar(u.pagina, filtro, u.bloque, false), comparado: false, sinComparar: null };
    if (comparar && motivo === null && via !== "cruce" && via !== null && u.bloque.consulta) {
      const q = u.bloque.consulta;
      const sinCompararPor = (causa: CausaSinComparar): EntradaResuelta => ({ ...base, pagina: u.pagina, original: u.bloque, vista: vistaDeForma(u.bloque, e), carga: grupos.agregar(u.pagina, filtro, u.bloque, false), comparado: false, sinComparar: null, causaSinComparar: causa });
      const enumerados = opciones.gruposDe?.(comparar) ?? null;
      if (!enumerados) return sinCompararPor({ tipo: "sin_grupos" });
      const { elegidos, sinCasos, conCasos, todos } = gruposQueSePiden(enumerados, eleccion?.grupos ?? null);
      if (conCasos === 0) return sinCompararPor({ tipo: "sin_grupos" });
      if (conCasos === 1) return sinCompararPor({ tipo: "un_grupo", grupo: elegidos[0].etiqueta });
      if (q.cruce === comparar || q.variables.includes(comparar)) return sinCompararPor({ tipo: "misma", variable: comparar });
      // Un filtro (de la escena o fijo) sobre la pregunta de comparar dejaría a cada grupo con dos códigos de ella.
      if (filtro.some((f) => f.variable === comparar) || fijosDe(u.bloque, u.pagina).some((f) => f.variable === comparar)) return sinCompararPor({ tipo: "filtro" });
      const vista = sinCompararConElTotal(u.bloque);
      const comun = { ...base, pagina: u.pagina, original: u.bloque, comparado: true, sinComparar: null, vistaSinComparar: vistaDeForma(u.bloque, e) } as const;
      const junta: LugarDeCarga = { grupo: GRUPO_POR_PARTES, bloque: base.clave };
      const pedido = (v: PedidoPorPartes["via"], partes: ParteDelPedido[]): PedidoPorPartes => ({ via: v, comparar, partes, sinCasos, fuera: conCasos - elegidos.length, conCasos, todos });
      // F: la consulta del gráfico una vez por grupo, en el grupo de carga de los comparados (un solo pedido).
      const deGrupos = (): EntradaResuelta => {
        if (tablero.proteccion === "estricta") return sinCompararPor({ tipo: "estricta" });
        if (q.filtro) return sinCompararPor({ tipo: "filtro" });
        const bloques = elegidos.map((g) => ({ ...vista, id: idDelGrupo(u.bloque.id, g.codigo), consulta: consultaDelGrupo(q, { variable: comparar, codigo: g.codigo }) }));
        if (!bloques.every((b) => cabeElPedido(b, u.pagina, filtro))) return sinCompararPor({ tipo: "filtro" });
        const partes = bloques.map((b, i) => ({ clave: elegidos[i].codigo, etiqueta: elegidos[i].etiqueta, lugar: grupos.agregar(u.pagina, filtro, b, true) }));
        return { ...comun, vista, carga: junta, porPartes: pedido("grupos", partes) };
      };
      if (via === "grupos") return deGrupos();
      if (via === "paneles_o_sustitucion") {
        // Paneles con pocos grupos y segmentos (la regla de `formaComparada.ts`); si no, o si no se pueden pedir grupo por
        // grupo, el gráfico se parte por la pregunta de comparar en lugar de la suya, y lo dice.
        const segmentos = (q.cruce ? (opciones.gruposDe?.(q.cruce) ?? []) : []).filter((g) => g.n > 0).length;
        const forma = automatica({ tipo: u.bloque.tipo === "cruce" ? "cruce" : "mapaCalor", g: elegidos.length, k: segmentos, w: LUGARES.foco.w, h: LUGARES.foco.h, segmentos, columnas: segmentos }).forma;
        const enPaneles = forma === "paneles" ? deGrupos() : null;
        if (enPaneles?.comparado) return enPaneles;
        const sustituido: Bloque = { ...vista, consulta: consultaSustituida(q, comparar) };
        if (!cabeElPedido(sustituido, u.pagina, filtro)) return sinCompararPor({ tipo: "filtro" });
        return { ...comun, vista: sustituido, carga: grupos.agregar(u.pagina, filtro, sustituido, true), sustituida: { antes: q.cruce ?? "", ahora: comparar } };
      }
      if (via === "items") {
        // Porcentajes y promedios de escala, del cruce de cada ítem; medias y conteos, grupo por grupo con solo esos
        // ítems (M1): un porcentaje de la fila es el mismo de las barras y de la tarjeta.
        const delCruce = q.items.filter(itemPorCruce);
        const porGrupo = q.items.filter((it) => !itemPorCruce(it));
        const bloques = delCruce.map((it) => ({ ...vista, id: idDelItem(u.bloque.id, it.id), consulta: consultaDelItem(q, it, comparar) }));
        if (!bloques.every((b) => cabeElPedido(b, u.pagina, filtro))) return sinCompararPor({ tipo: "filtro" });
        let deGrupos: Bloque[] = [];
        if (porGrupo.length) {
          if (tablero.proteccion === "estricta") return sinCompararPor({ tipo: "estricta" });
          if (q.filtro) return sinCompararPor({ tipo: "filtro" });
          const soloEsos = { ...q, items: porGrupo };
          deGrupos = elegidos.map((g) => ({ ...vista, id: idDelGrupo(u.bloque.id, g.codigo), consulta: consultaDelGrupo(soloEsos, { variable: comparar, codigo: g.codigo }) }));
          if (!deGrupos.every((b) => cabeElPedido(b, u.pagina, filtro))) return sinCompararPor({ tipo: "filtro" });
        }
        const partes = [
          ...bloques.map((b, i) => ({ clave: delCruce[i].id, etiqueta: delCruce[i].id, lugar: grupos.agregar(u.pagina, filtro, b, true) })),
          ...deGrupos.map((b, i) => ({ clave: claveDeGrupoEnFila(elegidos[i].codigo), etiqueta: elegidos[i].etiqueta, lugar: grupos.agregar(u.pagina, filtro, b, true) })),
        ];
        const p = pedido("items", partes);
        return { ...comun, vista, carga: junta, porPartes: porGrupo.length ? { ...p, itemsPorGrupo: porGrupo.map((it) => it.id) } : p };
      }
      // M: el mapa o las áreas por id con el grupo como filtro declarado; se piden al final, si caben en el tope.
      const filtros = (codigo: string): Filtro[] => [...filtro.filter((f) => f.variable !== comparar), { variable: comparar, codigo }];
      if (!corteDeclarado(tablero, filtros(elegidos[0].codigo))) return sinCompararPor({ tipo: "mapa_sin_declarar", variable: comparar });
      if (!cabeElPedido(u.bloque, u.pagina, filtros(elegidos[0].codigo))) return sinCompararPor({ tipo: "filtro" });
      const x: EntradaResuelta = { ...comun, vista, carga: junta, porPartes: pedido("mapas", []) };
      mapas.push({ x, elegidos, filtros });
      return x;
    }
    if (comparar && motivo === null) {
      const comparado = sinCompararConElTotal(bloqueComparado(u.bloque, comparar));
      return { ...base, pagina: u.pagina, original: u.bloque, vista: comparado, carga: grupos.agregar(u.pagina, filtro, comparado, true), comparado: true, sinComparar: null, vistaSinComparar: vistaDeForma(u.bloque, e) };
    }
    const tieneDatos = u.bloque.consulta !== null || u.bloque.tipo === "ficha_tecnica";
    return {
      ...base,
      pagina: u.pagina,
      original: u.bloque,
      vista: vistaDeForma(u.bloque, e),
      carga: tieneDatos ? grupos.agregar(u.pagina, filtro, u.bloque, false) : null,
      comparado: false,
      sinComparar: motivo,
    };
  };
  const entradas = escena.clase ? [] : ordenDeEntradas(escena).map((x) => resolver(x));

  // La vista general de la página muestra también los bloques que no lista, atenuados.
  let restoDePagina: EntradaResuelta[] = [];
  if (!escena.clase && escena.composicion === "pagina" && escena.encuadre.pagina) {
    const pagina = tablero.paginas.find((p) => p.id === escena.encuadre.pagina);
    const listados = new Set(escena.encuadre.bloques.map((e) => e.bloque));
    restoDePagina = (pagina?.bloques ?? [])
      .filter((b) => !listados.has(b.id))
      .map((b) => resolver({ bloque: b.id, lado: null, filtro: [], forma: null, item: null, tramo: null }, true));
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
    const nuevas = new Set(m.elegidos.map((g) => grupos.claveDe(m.x.pagina, m.filtros(g.codigo), original, false)).filter((k) => !grupos.tiene(k)));
    const libres = MAX_GRUPOS_DE_CARGA - grupos.cuantos();
    if (nuevas.size > libres) {
      Object.assign(m.x, { comparado: false, vista: m.x.vistaSinComparar ?? original, carga: m.x.total ?? grupos.agregar(m.x.pagina, m.x.filtro, original, false), porPartes: null, total: null, causaSinComparar: { tipo: "mapa_tope", maximo: Math.max(0, libres) } });
      continue;
    }
    const partes = m.elegidos.map((g) => ({ clave: g.codigo, etiqueta: g.etiqueta, lugar: grupos.agregar(m.x.pagina, m.filtros(g.codigo), original, false) }));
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
    if (!x.porPartes || x.carga?.grupo !== GRUPO_POR_PARTES) continue;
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
