/**
 * Qué pide un gráfico comparado (contrato comparar-guardar-publicar, 3.1 a 3.3 y 4.2): una sola regla para responder en
 * vivo, el guion, Armar y el tablero publicado. Solo cambia de dónde salen las cifras (del motor en la app, del paquete
 * en el visor) y de dónde salen los grupos (`GET /fuente?filtro=` en la app, `categorias_de_comparar` en el visor).
 *
 * Para un bloque, la pregunta de comparar y el filtro de su entrada dice:
 *
 * - si se compara (`motivoSinComparar`) y por qué vía (`viaDeComparar`);
 * - si en esta escena no puede, con su causa, en este orden: primero lo que decide el documento (la misma pregunta, un
 *   filtro sobre la pregunta de comparar, la protección estricta, el filtro fijo del bloque, un pedido que no cabe, un
 *   mapa sin la pregunta declarada) y después lo que depende de los datos (sin grupos, un solo grupo);
 * - qué grupos se comparan: hasta 12, por sus casos sin ponderar contados con el corte del bloque, con empate por el
 *   orden del cuestionario (`gruposElegidos`); los guardados mandan si dejan dos o más con casos;
 * - qué partes se piden: la consulta partida (`cruce`), una por grupo (`grupos`), una por ítem y una por grupo con las
 *   medias y los conteos (`items`), paneles o la sustitución (`paneles_o_sustitucion`) y un estado por grupo (`mapas`).
 *
 * En protección estricta no se leen los grupos (no viajan en el paquete): lo que sale del cruce elige con sus bases.
 *
 * Archivo puro, sin React: lo comparten la app y el visor y lo prueba `pedidoComparado.fixture.test.ts` con los casos
 * que lee también R (`.tablero_escena_pedido_comparado`).
 */

import { gruposQueSePiden, idDelGrupo, idDelItem, claveDeGrupoEnFila, type CausaSinComparar, type GrupoEnumerado, type GrupoSinCasos } from "../bloques/comparado/porPartes";
import { bloqueComparado, consultaDelGrupo, consultaDelItem, consultaSustituida, itemPorCruce, motivoSinComparar, viaDeComparar, type MotivoSinComparar, type ViaDeComparar } from "../modelo/consultaComparada";
import { corteDelBloque, fijosDe, TOPE_DE_FILTROS, variablesPropias } from "../modelo/corteDeBloque";
import type { Bloque, Filtro, Pagina, Tablero } from "../modelo/tipos";
import { automatica, LUGARES } from "./formaComparada";

/** Lo que dice `GruposDe` cuando el origen no trae los grupos con ese corte (el tablero publicado, con otro filtro). */
export const FUERA_DEL_CORTE = "fuera_del_corte";

/**
 * Los grupos de una pregunta contados con un corte, en la base del bloque. `undefined`: todavía no llegan (la entrada
 * queda cargando); `null`: quien monta no sabe enumerarlos (la pregunta no está en la fuente); `FUERA_DEL_CORTE`: el
 * origen solo los trae con el corte de la escena guardada.
 */
export type GruposDe = (variable: string, corte: readonly Filtro[], base: string | null, escena?: string) => readonly GrupoEnumerado[] | null | undefined | typeof FUERA_DEL_CORTE;

export type ContextoDelPedido = {
  tablero: Pick<Tablero, "proteccion" | "cortes">;
  pagina: Pick<Pagina, "filtro"> | null;
  bloque: Bloque;
  comparar: string;
  /** El filtro de la entrada: el de la escena con el propio de la entrada (`filtrosDelLado`). */
  filtro: readonly Filtro[];
  gruposDe?: GruposDe;
  /** Los grupos elegidos (en vivo o guardados en la entrada); `null`, los de partida. */
  pedidos: readonly string[] | null;
  /**
   * Un cruce o un mapa de calor ya publicado: `true` en paneles, `false` por sustitución (lo decidió el motor con sus
   * segmentos, que el visor no enumera). Sin él, se decide con los segmentos que da `gruposDe`.
   */
  paneles?: boolean;
};

/** Una parte que se pide. En los mapas no hay consulta: se lee el estado de página con `corte`. */
export type ParteComparada = {
  /** `null` en el cruce y la sustitución; el código del grupo; el id del ítem; `@<codigo>` en una fila mixta. */
  parte: string | null;
  /** Clave en la carga junta (la misma que `parte`, o "" en el cruce). */
  clave: string;
  etiqueta: string;
  /** El bloque que se pide (con su id propio en las partes); `null` en los mapas. */
  bloque: Bloque | null;
  corte?: Filtro[];
};

export type GruposDelPedido = {
  elegidos: { codigo: string; etiqueta: string }[];
  sinCasos: GrupoSinCasos[];
  conCasos: number;
  todos: GrupoSinCasos[];
};

export type PedidoComparado =
  | { estado: "sin_comparar"; motivo: MotivoSinComparar }
  | { estado: "causa"; via: ViaDeComparar; causa: CausaSinComparar }
  /** Faltan los grupos de la pregunta de comparar con este corte: la entrada queda cargando. */
  | { estado: "esperando"; via: ViaDeComparar }
  /** El origen no trae esta comparación con este corte: el gráfico entero, Total incluido, lo dice (contrato, 5). */
  | { estado: "sin_este_corte"; via: ViaDeComparar }
  | {
      estado: "pedido";
      via: ViaDeComparar;
      /** `null` en protección estricta, o si quien monta no enumera los grupos: el cruce elige con sus bases. */
      grupos: GruposDelPedido | null;
      corteDeGrupos: Filtro[] | null;
      sustituida: { antes: string; ahora: string } | null;
      partes: ParteComparada[];
      /** Fila de cifras mixta: los ítems de media o conteo, que se piden grupo por grupo. */
      itemsPorGrupo?: string[];
    };

/** "Comparar con el total" se apaga al comparar: el Total del comparado es el gráfico sin comparar. */
export function sinCompararConElTotal(b: Bloque): Bloque {
  return b.consulta?.comparar_total ? { ...b, consulta: { ...b.consulta, comparar_total: false } } : b;
}

/**
 * El filtro con que se piden las cifras de un bloque: sin los filtros sobre su propia pregunta (o su segmento), que no
 * lo parten (`corteDelBloque`, `propios`). Solo con hasta dos filtros: con más, el corte lee los dos primeros y quitar
 * uno cambiaría cuáles se aplican.
 */
export function filtroDeCarga(bloque: Bloque, filtro: readonly Filtro[]): Filtro[] {
  if (!filtro.length || filtro.length > TOPE_DE_FILTROS) return [...filtro];
  const propias = variablesPropias(bloque);
  return filtro.filter((f) => !propias.has(f.variable));
}

/**
 * ¿El pedido de `bloque` con `filtro` lleva todos sus filtros? Con uno de más, el corte dejaría uno fuera sin decirlo
 * (un bloque partido admite un solo filtro además de su segmento; un filtro fijo cuenta).
 */
export function cabeElPedido(bloque: Bloque, pagina: Pick<Pagina, "filtro"> | null, filtro: readonly Filtro[]): boolean {
  const lector = filtroDeCarga(bloque, filtro);
  if (lector.length > TOPE_DE_FILTROS) return false;
  const c = corteDelBloque(bloque, pagina, lector);
  return !c.ignorados.some((f) => f.causa === "tope") && fijosDe(bloque, pagina).every((f) => c.aplica.some((a) => a.variable === f.variable));
}

/** ¿El motor acepta pedir un bloque por id con un corte de estas preguntas? Cada una declarada y, con dos, cruzar dos. */
function corteDeclarado(cortes: Tablero["cortes"], variables: readonly string[]): boolean {
  const unicas = [...new Set(variables)];
  return !!cortes && unicas.every((v) => cortes.variables.includes(v)) && (unicas.length < 2 || cortes.cruzar_dos);
}

/** El código con que se prueba si un pedido cabe antes de saber los grupos: el tope no depende del código. */
const CUALQUIERA = "~";

export function pedidoComparado(ctx: ContextoDelPedido): PedidoComparado {
  const { bloque, comparar, pagina } = ctx;
  const motivo = motivoSinComparar(bloque);
  const via = motivo === null ? viaDeComparar(bloque) : null;
  if (motivo !== null || via === null || !bloque.consulta) return { estado: "sin_comparar", motivo: motivo ?? "tipo" };
  const q = bloque.consulta;
  const filtro = [...ctx.filtro];
  const causa = (c: CausaSinComparar): PedidoComparado => ({ estado: "causa", via, causa: c });
  const estricta = ctx.tablero.proteccion === "estricta";
  const vista = sinCompararConElTotal(bloque);

  // 1. Lo que decide el documento.
  if (q.cruce === comparar || q.variables.includes(comparar)) return causa({ tipo: "misma", variable: comparar });
  // Un filtro (de la escena, de la entrada o fijo) sobre la pregunta de comparar dejaría a cada grupo con dos códigos de ella.
  if (filtro.some((f) => f.variable === comparar) || fijosDe(bloque, pagina).some((f) => f.variable === comparar)) return causa({ tipo: "filtro" });

  const delGrupo = (codigo: string, consulta = q): Bloque => ({ ...vista, id: idDelGrupo(bloque.id, codigo), consulta: consultaDelGrupo(consulta, { variable: comparar, codigo }) });
  const cabenTodos = (bloques: readonly Bloque[]): boolean => bloques.every((b) => cabeElPedido(b, pagina, filtro));
  const filtrosDelMapa = (codigo: string): Filtro[] => [...filtro.filter((f) => f.variable !== comparar), { variable: comparar, codigo }];

  // Paneles o sustitución: en estricta no se pide grupo por grupo; se parte por la de comparar en lugar de la suya.
  const sustituido: Bloque = { ...vista, consulta: consultaSustituida(q, comparar) };
  const delCruce = via === "items" ? q.items.filter(itemPorCruce) : [];
  const porGrupo = via === "items" ? q.items.filter((it) => !itemPorCruce(it)) : [];
  const deItems = delCruce.map((it) => ({ ...vista, id: idDelItem(bloque.id, it.id), consulta: consultaDelItem(q, it, comparar) }));
  const comparado = sinCompararConElTotal(bloqueComparado(bloque, comparar));

  if (via === "grupos" || via === "mapas" || (via === "items" && porGrupo.length)) {
    if (estricta) return causa({ tipo: "estricta" });
    if (via !== "mapas" && q.filtro) return causa({ tipo: "filtro" });
  }
  if (via === "cruce" && !cabeElPedido(comparado, pagina, filtro)) return causa({ tipo: "filtro" });
  if (via === "grupos" && !cabenTodos([delGrupo(CUALQUIERA)])) return causa({ tipo: "filtro" });
  if (via === "items" && (!cabenTodos(deItems) || (porGrupo.length && !cabenTodos([delGrupo(CUALQUIERA, { ...q, items: porGrupo })])))) return causa({ tipo: "filtro" });
  if (via === "mapas") {
    if (!cabeElPedido(bloque, pagina, filtrosDelMapa(CUALQUIERA))) return causa({ tipo: "filtro" });
    if (!corteDeclarado(ctx.tablero.cortes, filtrosDelMapa(CUALQUIERA).map((f) => f.variable))) return causa({ tipo: "mapa_sin_declarar", variable: comparar });
  }
  const sustitucionEstricta = via === "paneles_o_sustitucion" && estricta;
  if (sustitucionEstricta && !cabeElPedido(sustituido, pagina, filtro)) return causa({ tipo: "filtro" });

  // 2. Los grupos, contados con el corte del bloque. En estricta no se leen: no viajan en el paquete.
  const corteDeGrupos = estricta ? null : corteDelBloque(bloque, pagina, filtroDeCarga(bloque, filtro)).aplica;
  const base = q.base_datos ?? null;
  const enumerados = corteDeGrupos === null || !ctx.gruposDe ? null : ctx.gruposDe(comparar, corteDeGrupos, base);
  if (enumerados === undefined) return { estado: "esperando", via };
  if (enumerados === FUERA_DEL_CORTE) return { estado: "sin_este_corte", via };
  let grupos: GruposDelPedido | null = null;
  if (enumerados !== null) {
    grupos = gruposQueSePiden(enumerados, ctx.pedidos);
    if (grupos.conCasos === 0) return causa({ tipo: "sin_grupos" });
    if (grupos.conCasos === 1) return causa({ tipo: "un_grupo", grupo: grupos.elegidos[0].etiqueta });
  } else if (via !== "cruce" && !estricta && !(via === "items" && !porGrupo.length)) {
    // Sin enumerar los grupos no se sabe qué pedir grupo por grupo ni si hay paneles.
    return causa({ tipo: "sin_grupos" });
  }
  const pedido = (partes: ParteComparada[], extra: { sustituida?: { antes: string; ahora: string } | null; itemsPorGrupo?: string[] } = {}): PedidoComparado => ({
    estado: "pedido",
    via,
    grupos,
    corteDeGrupos: grupos ? corteDeGrupos : null,
    sustituida: extra.sustituida ?? null,
    partes,
    ...(extra.itemsPorGrupo ? { itemsPorGrupo: extra.itemsPorGrupo } : {}),
  });
  const elegidos = grupos?.elegidos ?? [];
  const deGrupos = (consulta = q): ParteComparada[] => elegidos.map((g) => ({ parte: g.codigo, clave: g.codigo, etiqueta: g.etiqueta, bloque: delGrupo(g.codigo, consulta) }));

  // 3. Las partes.
  if (via === "cruce") return pedido([{ parte: null, clave: "", etiqueta: "", bloque: comparado }]);
  if (via === "grupos") return pedido(deGrupos());
  if (via === "paneles_o_sustitucion") {
    // Paneles con pocos grupos y segmentos (la regla de `formaComparada.ts`); si no, la sustitución, que se dice.
    if (!sustitucionEstricta && grupos && q.cruce && ctx.paneles !== false) {
      let enPaneles = ctx.paneles === true;
      if (ctx.paneles === undefined) {
        const delSegmento = ctx.gruposDe?.(q.cruce, corteDeGrupos ?? [], base);
        if (delSegmento === undefined) return { estado: "esperando", via };
        if (delSegmento === FUERA_DEL_CORTE) return { estado: "sin_este_corte", via };
        const segmentos = (delSegmento ?? []).filter((g) => g.n > 0).length;
        enPaneles = automatica({ tipo: bloque.tipo === "cruce" ? "cruce" : "mapaCalor", g: elegidos.length, k: segmentos, w: LUGARES.foco.w, h: LUGARES.foco.h, segmentos, columnas: segmentos }).forma === "paneles";
      }
      if (enPaneles && q.filtro === null && cabenTodos([delGrupo(CUALQUIERA)])) return pedido(deGrupos());
    }
    if (!cabeElPedido(sustituido, pagina, filtro)) return causa({ tipo: "filtro" });
    return pedido([{ parte: null, clave: "", etiqueta: "", bloque: sustituido }], { sustituida: { antes: q.cruce ?? "", ahora: comparar } });
  }
  if (via === "items") {
    // Porcentajes y promedios de escala, del cruce de cada ítem; medias y conteos, grupo por grupo con solo esos ítems
    // (M1): un porcentaje de la fila es el mismo de las barras y de la tarjeta.
    const partes: ParteComparada[] = [
      ...deItems.map((b, i) => ({ parte: delCruce[i].id, clave: delCruce[i].id, etiqueta: delCruce[i].id, bloque: b })),
      ...(porGrupo.length ? elegidos.map((g) => ({ parte: claveDeGrupoEnFila(g.codigo), clave: claveDeGrupoEnFila(g.codigo), etiqueta: g.etiqueta, bloque: delGrupo(g.codigo, { ...q, items: porGrupo }) })) : []),
    ];
    return pedido(partes, porGrupo.length ? { itemsPorGrupo: porGrupo.map((it) => it.id) } : {});
  }
  // M: el mapa o las áreas por id con el grupo como filtro declarado: un estado de página por grupo.
  return pedido(elegidos.map((g) => ({ parte: g.codigo, clave: g.codigo, etiqueta: g.etiqueta, bloque: null, corte: filtrosDelMapa(g.codigo) })));
}
