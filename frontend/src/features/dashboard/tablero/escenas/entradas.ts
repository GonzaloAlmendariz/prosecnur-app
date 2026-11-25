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

import { TIPOS_CIFRA_PRINCIPAL } from "../modelo/composiciones";
import { bloqueComparado, motivoSinComparar, motivoSinCompararEnVivo, type MotivoSinComparar } from "../modelo/consultaComparada";
import { claveDeCorte, TOPE_DE_FILTROS, variablesPropias } from "../modelo/corteDeBloque";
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
  agregar(pagina: Pagina | null, filtroDeLaEntrada: Filtro[], bloque: Bloque, comparado: boolean): LugarDeCarga {
    const filtro = filtroDeCarga(bloque, filtroDeLaEntrada);
    const propio = pagina === null;
    const clave = `${propio ? PAGINA_DE_PROPIOS : pagina.id}|${comparado ? "c" : "s"}|${claveDeCorte(filtro)}`;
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
export function resolverEscena(tablero: Tablero, recorrido: Pick<Recorrido, "id" | "graficos">, escena: Escena, enVivo = false): EscenaResuelta {
  const grupos = new Grupos(recorrido.id);
  const comparar = escena.estado.comparar;
  const motivoDe = enVivo ? motivoSinCompararEnVivo : motivoSinComparar;
  const resolver = (e: EntradaDeEncuadre): EntradaResuelta => {
    const u = ubicar(tablero, recorrido, e.bloque);
    const filtro = filtrosDelLado(escena.estado.filtro, e.filtro);
    const base = { clave: claveDeEntrada(e), entrada: e, filtro, tramo: e.tramo };
    if (!u) return { ...base, pagina: null, original: null, vista: null, carga: null, comparado: false, sinComparar: null };
    const motivo = comparar ? motivoDe(u.bloque) : null;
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
  const entradas = escena.clase ? [] : ordenDeEntradas(escena).map(resolver);

  // La vista general de la página muestra también los bloques que no lista, atenuados.
  let restoDePagina: EntradaResuelta[] = [];
  if (!escena.clase && escena.composicion === "pagina" && escena.encuadre.pagina) {
    const pagina = tablero.paginas.find((p) => p.id === escena.encuadre.pagina);
    const listados = new Set(escena.encuadre.bloques.map((e) => e.bloque));
    restoDePagina = (pagina?.bloques ?? [])
      .filter((b) => !listados.has(b.id))
      .map((b) => resolver({ bloque: b.id, lado: null, filtro: [], forma: null, item: null, tramo: null }));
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
    if (x.comparado && x.original?.consulta) x.total = grupos.agregar(x.pagina, x.filtro, x.original, false);
  }

  return { escena, entradas, restoDePagina, cifras, grupos: grupos.lista() };
}

/** Las escenas de un recorrido: la que guarda el motor o, en un paso que se editó sin guardar, la que se guardaría. */
export function escenasDelRecorrido(tablero: Tablero, recorrido: Recorrido): Escena[] {
  const indice = indiceDeEscenas(tablero.paginas, [recorrido]);
  const paginas = new Set(tablero.paginas.map((p) => p.id));
  return recorrido.pasos.map((p) => escenaDePaso(p, { indice, paginas, recorrido: recorrido.id }));
}
