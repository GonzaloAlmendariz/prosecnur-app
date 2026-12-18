/**
 * Resaltado cruzado e interacciones entre bloques (plan, etapa E5; prototipo,
 * `tmp/revamp-dashboard/js/resaltado.js`).
 *
 * Un clic en una categoría de un bloque la RESALTA en todos los bloques que la
 * tienen y atenúa lo demás: es solo visual, ninguna cifra cambia. El analista
 * puede pedir, bloque por bloque, que el clic de un bloque filtre a otro o no lo
 * afecte (`bloque.interaccion.destinos[idDestino]`, "filtra" o "ignora"; "resalta"
 * es el de partida y no se escribe). Filtrar con un clic es aplicar un filtro
 * declarado solo a esos bloques: viaja a R en el corte del bloque, con el mínimo
 * de casos y la protección de siempre, y respeta el tope de filtros de
 * `corteDelBloque`, que lo dice en el pie del bloque cuando no se puede.
 *
 * Resaltar y filtrar por la misma pregunta no se combinan: resaltar una
 * categoría quita el filtro de esa pregunta.
 *
 * Puro y sin dependencias de la app: el visor publicado lo usa igual. Lo prueba
 * `Resaltado.test.ts`.
 */

import { conVariasOpciones } from "../../modelo/filtroConVarias";
import type { FiltroActivo, Resaltado } from "../../modelo/contratoVista";
import type { Bloque, Filtro, ObjetoLibre, Pagina } from "../../modelo/tipos";
import { opcionDelFiltroPropio } from "../../modelo/corteDeBloque";

export type ModoDeClic = "resalta" | "filtra" | "ignora";

/** Los tres modos, en el orden y con el nombre del prototipo. */
export const MODOS_DE_CLIC: readonly (readonly [ModoDeClic, string])[] = [
  ["resalta", "Resalta"],
  ["filtra", "Filtra"],
  ["ignora", "No afecta"],
];

/** Por defecto un clic resalta: no recalcula ni crea subgrupos chicos. */
export const MODO_DE_PARTIDA: ModoDeClic = "resalta";

const esModo = (v: unknown): v is ModoDeClic => v === "resalta" || v === "filtra" || v === "ignora";

function destinosDe(interaccion: ObjetoLibre): Record<string, ModoDeClic> {
  const d = interaccion.destinos;
  if (!d || typeof d !== "object" || Array.isArray(d)) return {};
  const salida: Record<string, ModoDeClic> = {};
  for (const [id, modo] of Object.entries(d)) if (esModo(modo)) salida[id] = modo;
  return salida;
}

/**
 * Cómo afecta un clic en `origen` al bloque `destinoId`. Sin elección para ese
 * destino vale el modo general del bloque (`interaccion.modo`, la forma del
 * documento de partida) y, sin él, el de partida.
 */
export function modoDeClic(origen: Bloque, destinoId: string): ModoDeClic {
  const propio = destinosDe(origen.interaccion)[destinoId];
  if (propio) return propio;
  return esModo(origen.interaccion.modo) ? origen.interaccion.modo : MODO_DE_PARTIDA;
}

/** `interaccion` con el modo de un destino cambiado. El de partida no se escribe. */
export function conModoDeClic(interaccion: ObjetoLibre, destinoId: string, modo: ModoDeClic): ObjetoLibre {
  const destinos: Record<string, ModoDeClic> = { ...destinosDe(interaccion) };
  const general = esModo(interaccion.modo) ? interaccion.modo : MODO_DE_PARTIDA;
  if (modo === general) delete destinos[destinoId];
  else destinos[destinoId] = modo;
  const siguiente: ObjetoLibre = { ...interaccion };
  if (Object.keys(destinos).length) siguiente.destinos = destinos;
  else delete siguiente.destinos;
  return siguiente;
}

/** Si el bloque tiene consulta; un bloque sin cifras no reacciona al clic. */
export function esDeDatos(b: Bloque): boolean {
  return b.consulta !== null;
}

/** Los otros bloques con datos de la página: los que un clic en `origen` puede afectar. */
export function destinosPosibles(origen: Bloque, pagina: Pagina): Bloque[] {
  return pagina.bloques.filter((b) => b.id !== origen.id && esDeDatos(b));
}

/** ¿El clic de este bloque filtra a algún otro de la página? */
export function filtraAlguno(origen: Bloque, pagina: Pagina): boolean {
  return destinosPosibles(origen, pagina).some((b) => modoDeClic(origen, b.id) === "filtra");
}

/** Qué hace un clic: resalta, salvo que el bloque filtre a otro. Con Ctrl o Cmd siempre resalta. */
export function accionDelClic(origen: Bloque, pagina: Pagina, conModificador = false): "resalta" | "filtra" {
  return !conModificador && filtraAlguno(origen, pagina) ? "filtra" : "resalta";
}

/** Lo que el lector fijó con un clic: la categoría y el bloque donde se hizo. */
export type Fijado = { categoria: NonNullable<Resaltado>; origen: string | null; accion: "resalta" | "filtra" } | null;

const misma = (a: Resaltado, b: Resaltado) => a !== null && b !== null && a.variable === b.variable && a.codigo === b.codigo;

/**
 * Un clic en una categoría. Volver a tocar la misma la suelta. Resaltar quita del
 * filtro del lector la misma pregunta (nunca queda una pregunta filtrada y resaltada).
 */
export function alternarFijado(
  actual: Fijado,
  categoria: NonNullable<Resaltado>,
  origen: string | null,
  accion: "resalta" | "filtra",
  filtro: FiltroActivo,
): { fijado: Fijado; filtro: FiltroActivo } {
  if (actual && misma(actual.categoria, categoria) && actual.accion === accion) return { fijado: null, filtro };
  const sinMisma = accion === "resalta" ? filtro.filter((f) => f.variable !== categoria.variable) : filtro;
  return { fijado: { categoria, origen, accion }, filtro: sinMisma.length === filtro.length ? filtro : sinMisma };
}

/** Un filtro del lector por una pregunta suelta el resaltado de esa pregunta. */
export function fijadoTrasFiltrar(fijado: Fijado, filtro: FiltroActivo): Fijado {
  if (!fijado || fijado.accion !== "resalta") return fijado;
  return filtro.some((f) => f.variable === fijado.categoria.variable) ? null : fijado;
}

/**
 * La categoría resaltada que ve un bloque. El puntero resalta en toda la página; lo
 * fijado con un clic, en todos salvo los que el bloque de origen declaró "No afecta"
 * o "Filtra" (esos se filtran, no se resaltan). El bloque de origen la resalta siempre.
 */
export function resaltadoDelBloque(bloque: Bloque, pagina: Pagina, fijado: Fijado, puntero: Resaltado): Resaltado {
  if (puntero) return puntero;
  if (!fijado) return null;
  if (!fijado.origen || fijado.origen === bloque.id) return fijado.categoria;
  const origen = pagina.bloques.find((b) => b.id === fijado.origen);
  if (!origen) return fijado.categoria;
  if (fijado.accion === "filtra") return null;
  return modoDeClic(origen, bloque.id) === "ignora" ? null : fijado.categoria;
}

/**
 * Resaltado de cada bloque de la página, para pasarlo bloque por bloque. Sin un resaltado del lector, el bloque de la
 * pregunta de un filtro activo marca la opción filtrada.
 */
export function resaltadosDeLaPagina(pagina: Pagina, fijado: Fijado, puntero: Resaltado, filtro: FiltroActivo = []): Record<string, Resaltado> {
  return Object.fromEntries(pagina.bloques.map((b) => [b.id, resaltadoDelBloque(b, pagina, fijado, puntero) ?? opcionDelFiltroPropio(b, filtro)]));
}

export type FiltrosDeLaPagina = {
  /** Filtro del lector de cada bloque que el clic filtra. Los que no aparecen usan el del lector. */
  porBloque: Record<string, FiltroActivo>;
  /** Por qué un bloque que debía filtrarse no se filtró, en llano. */
  notas: Record<string, string>;
};

/**
 * Filtros de cada bloque con un clic que filtra. Los destinos "Filtra" del bloque
 * de origen reciben el filtro del lector más la categoría del clic, que reemplaza a
 * una de la misma pregunta. Solo se filtra por una pregunta declarada como filtro:
 * es la que R acepta, con su mínimo y su protección. El tope lo aplica después
 * `corteDelBloque`, que deja fuera el filtro del clic y lo dice en el pie.
 */
export function filtrosDeLaPagina(
  pagina: Pagina,
  filtroLector: FiltroActivo,
  fijado: Fijado,
  declarados: readonly string[],
  titulo: (b: Bloque) => string,
  rotulo: (variable: string) => string,
): FiltrosDeLaPagina {
  const salida: FiltrosDeLaPagina = { porBloque: {}, notas: {} };
  if (!fijado || fijado.accion !== "filtra" || !fijado.origen) return salida;
  const origen = pagina.bloques.find((b) => b.id === fijado.origen);
  if (!origen) return salida;
  const cat: Filtro = { variable: fijado.categoria.variable, codigo: fijado.categoria.codigo };
  for (const b of destinosPosibles(origen, pagina)) {
    if (modoDeClic(origen, b.id) !== "filtra") continue;
    if (!declarados.includes(cat.variable)) {
      salida.notas[b.id] = `${titulo(b)} no se filtra: ${rotulo(cat.variable)} no es un filtro del tablero.`;
      continue;
    }
    const resto = filtroLector.filter((f) => f.variable !== cat.variable);
    // Un filtro con varias opciones se usa solo (modelo/opcionesALaVez.ts): el tablero publicado no trae esa
    // combinación con otro filtro, así que el clic filtra solo por su categoría y lo dice.
    if (conVariasOpciones(resto)) {
      salida.porBloque[b.id] = [cat];
      salida.notas[b.id] = `${titulo(b)} se filtra solo por ${rotulo(cat.variable)}: un filtro con varias opciones no se combina con otro.`;
      continue;
    }
    salida.porBloque[b.id] = [...resto, cat];
  }
  return salida;
}

/**
 * Texto de la ficha de lo fijado en la barra de filtros: "Resaltado: Distrito, Ate (Vitarte)"
 * o, si el clic filtra, "Filtro por clic: Distrito, Ate (Vitarte)".
 */
export function textoDelResaltado(pregunta: string | null, categoria: string | null, accion: "resalta" | "filtra" = "resalta"): string {
  const prefijo = accion === "filtra" ? "Filtro por clic" : "Resaltado";
  const partes = [pregunta, categoria].filter((x): x is string => Boolean(x && x.trim()));
  return partes.length ? `${prefijo}: ${partes.join(", ")}` : prefijo;
}
