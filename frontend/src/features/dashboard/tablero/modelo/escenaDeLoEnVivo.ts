/**
 * "Guardar como escena" desde Presentar (contrato de escenas, 4.1): la respuesta dada en vivo entra al guion como
 * escena nueva justo después de la actual. Usa las operaciones del armado (`insertarEscena`, `validarEscena`) sin
 * cambiarlas.
 *
 * - Un gráfico traído pasa a gráfico propio del recorrido, con un id nuevo y único en el documento (1.9).
 * - El titular es el que nombra lo que se ve; el texto de apoyo, la lectura y la nota van vacíos.
 * - La escena guardada solo admite filtros declarados (1.7). Con un filtro que el tablero no declara no se guarda tal
 *   cual: vuelve `declarar` para ofrecerlo; con `declarar` se declara (y, con dos filtros, se permite combinarlos) y se
 *   guarda. Si la pregunta no sirve como filtro, se dice por qué no se puede.
 *
 * Archivo puro: lo prueba `escenaDeLoEnVivo.test.ts`.
 */

import { declararFiltro, combinarDosFiltros } from "./operaciones";
import { insertarEscena, recomponer } from "./operacionesDeEscenas";
import { idDeRecorrido, idsDeRecorridos, type Azar } from "./operacionesDeRecorridos";
import type { PreguntaEnVivo } from "./consultasEnVivo";
import { PREFIJO_TRAIDO } from "./consultasEnVivo";
import type { ElementoDeEscena, Escena, GraficoPropio, Recorrido, Tablero } from "./tipos";
import { validarEscena } from "./validarEscena";

export type GuardadoEnVivo =
  | { tipo: "listo"; documento: Tablero; id: string; indice: number }
  | { tipo: "declarar"; variables: string[]; combinar: boolean }
  | { tipo: "no_se_puede"; causa: string };

export type OpcionesDeGuardado = {
  /** Declarar los filtros que el tablero no tiene (y permitir combinar dos, si hace falta). */
  declarar?: boolean;
  preguntas: ReadonlyMap<string, Pick<PreguntaEnVivo, "nombre" | "corte">>;
  azar?: Azar;
};

/** Ids de bloque de todo el documento: un gráfico propio nuevo no repite ninguno. */
function idsDeBloques(t: Tablero): Set<string> {
  const usados = idsDeRecorridos(t);
  for (const p of t.paginas) for (const b of p.bloques) usados.add(b.id);
  return usados;
}

const renombrar = (id: string, mapa: ReadonlyMap<string, string>): string => mapa.get(id) ?? id;

/**
 * La escena viva (`escenaEnVivo`) y su recorrido, guardadas después de la escena `despuesDe` del recorrido `recorrido`
 * del documento `t`. Devuelve el documento nuevo y el lugar de la escena, o lo que falta para poder guardarla.
 */
export function guardarLoEnVivo(t: Tablero, recorrido: string, despuesDe: string, viva: { escena: Escena; recorrido: Recorrido }, opciones: OpcionesDeGuardado): GuardadoEnVivo {
  const r = t.recorridos.find((x) => x.id === recorrido);
  const i = r ? r.pasos.findIndex((p) => p.id === despuesDe) : -1;
  if (!r || i < 0) return { tipo: "no_se_puede", causa: "La escena ya no está en el recorrido." };
  const azar = opciones.azar ?? Math.random;

  // Los gráficos traídos pasan a gráficos propios con un id del documento.
  const usados = idsDeBloques(t);
  const mapa = new Map<string, string>();
  const nuevos: GraficoPropio[] = [];
  for (const g of viva.recorrido.graficos) {
    if (!g.id.startsWith(PREFIJO_TRAIDO) || !viva.escena.encuadre.bloques.some((x) => x.bloque === g.id)) continue;
    const id = idDeRecorrido("g", usados, azar);
    usados.add(id);
    mapa.set(g.id, id);
    nuevos.push({ ...g, id });
  }
  const e = viva.escena;
  const elementos = e.elementos.map((el): ElementoDeEscena => (el.tipo === "cifra" || el.tipo === "anotacion" ? { ...el, bloque: renombrar(el.bloque, mapa) } : el));
  const escena = recomponer({
    ...e,
    id: "",
    encuadre: { ...e.encuadre, bloques: e.encuadre.bloques.map((x) => ({ ...x, bloque: renombrar(x.bloque, mapa) })), principal: e.encuadre.principal ? renombrar(e.encuadre.principal, mapa) : null },
    elementos,
    apoyo: "",
    puntos: [],
    lectura: "",
    nota: "",
  });

  // Filtros que el tablero no declara: se ofrecen declarar; una pregunta que no sirve como filtro no se puede.
  const filtro = escena.estado.filtro;
  const faltan = [...new Set(filtro.map((f) => f.variable))].filter((v) => !t.cortes.variables.includes(v));
  const noSirve = faltan.find((v) => opciones.preguntas.get(v)?.corte !== true);
  if (noSirve) {
    const nombre = opciones.preguntas.get(noSirve)?.nombre ?? "La pregunta del filtro";
    return { tipo: "no_se_puede", causa: `${nombre} no sirve como filtro del tablero: un filtro es una pregunta de respuesta única.` };
  }
  const combinar = new Set(filtro.map((f) => f.variable)).size >= 2 && !t.cortes.cruzar_dos;
  if ((faltan.length || combinar) && !opciones.declarar) return { tipo: "declarar", variables: faltan, combinar };
  let doc = t;
  for (const v of faltan) doc = declararFiltro(doc, v, true);
  if (combinar) doc = combinarDosFiltros(doc, true);

  // El recorrido con sus gráficos nuevos; la escena se valida como la valida el motor.
  const rNuevo: Recorrido = nuevos.length ? { ...r, graficos: [...r.graficos, ...nuevos] } : r;
  doc = rNuevo === r ? doc : { ...doc, recorridos: doc.recorridos.map((x) => (x.id === recorrido ? rNuevo : x)) };
  const error = validarEscena({ ...escena, id: "s-provisional" }, doc, rNuevo);
  if (error) return { tipo: "no_se_puede", causa: error.mensaje };
  const hecho = insertarEscena(doc, recorrido, escena, despuesDe, azar);
  return { tipo: "listo", documento: hecho.documento, id: hecho.id, indice: i + 1 };
}

/** Lo que dice Presentar antes de declarar: qué filtros se suman al tablero y qué cambia para quien lo lee. */
export function textoDeDeclarar(variables: readonly string[], combinar: boolean, nombre: (variable: string) => string): string {
  const nombres = variables.map(nombre);
  const lista = nombres.length <= 1 ? (nombres[0] ?? "") : `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
  const partes: string[] = [];
  if (nombres.length === 1) partes.push(`${lista} no está entre los filtros del tablero. Al guardar se declara como filtro y el tablero publicado lo ofrece.`);
  else if (nombres.length > 1) partes.push(`${lista} no están entre los filtros del tablero. Al guardar se declaran como filtros y el tablero publicado los ofrece.`);
  if (combinar) partes.push("La escena usa dos filtros a la vez: el tablero pasa a permitir combinar dos filtros.");
  return partes.join(" ");
}
