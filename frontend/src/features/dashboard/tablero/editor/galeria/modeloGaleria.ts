/**
 * Lo que ofrece la galería "Tipo de gráfico" para un bloque (prototipo aprobado, `galeria.js`, `teselas`).
 *
 * - Qué tipos sirven para la pregunta y en qué orden lo dice `modelo/compatibles.ts`; aquí no se repite.
 * - Sobre eso se aplican los límites de cada tipo, que vienen de la tabla de capacidad (`limitesDelTipo.ts` es el
 *   único punto donde se consulta): un tipo que pasa su tope de opciones o de preguntas no se ofrece y dice por qué
 *   con la frase de la tabla; uno que agranda el bloque se ofrece diciendo a qué tamaño queda.
 * - El primero que se puede elegir es el recomendado.
 * - Un tipo que pide más preguntas de la misma escala se ofrece para completarlo si el estudio tiene las que
 *   faltan; si no, queda entre los no disponibles con esa causa.
 *
 * Archivo puro: sin React.
 */

import { cantidadesDe as cantidadesDelResultado } from "../../bloques/capacidadDelBloque";
import { veredictoDeResumen } from "../../modelo/capacidadDeTipos";
import { CATALOGO, resumenDe } from "../../modelo/catalogo";
import { tiposParaPregunta, type PerfilDePregunta, type TipoCompatible } from "../../modelo/compatibles";
import type { Bloque, Resultado, Tablero, TipoBloque } from "../../modelo/tipos";
import { TEXTO_DE_LO_QUE_PIDE, type ClaveDeResumen, type OpcionDeResumen } from "./resumenes";
import { cabidaDelTipo, causaPorCantidad, notaDeEspacio, type Cantidades, type Tamano } from "./limitesDelTipo";

export type EstadoDeOpcion = "elegida" | "disponible" | "incompleta" | "apagada";

export type OpcionDeTipo = {
  tipo: TipoBloque;
  nombre: string;
  estado: EstadoDeOpcion;
  /** Apagada: por qué no se ofrece. Una frase con su punto. */
  causa: string | null;
  /** Lo que conviene saber antes de elegirla (el bloque crece) o, en la elegida, el límite que ya pasa. */
  nota: string | null;
  /** Incompleta: preguntas que faltan como mínimo. */
  faltan: number | null;
  /** El tamaño al que crece el bloque al elegirla. */
  crece: Tamano | null;
  recomendado: boolean;
  /** Un gráfico de resumen (`resumenes.ts`): `tipo` es el que dibuja su tarjeta. */
  resumen?: ClaveDeResumen;
};

export type Galeria = {
  /** Las que se pueden elegir, en su orden; las que hay que completar van al final. */
  disponibles: OpcionDeTipo[];
  noDisponibles: OpcionDeTipo[];
};

export type EntradaDeGaleria = {
  bloque: Pick<Bloque, "id" | "tipo" | "posicion" | "consulta" | "aspecto">;
  perfil: PerfilDePregunta;
  /** Para saber a qué tamaño queda el bloque. Sin él no se avisa del tamaño. */
  tablero?: Tablero | null;
  /** Opciones de la pregunta del bloque (las de su lista); `null` si no se sabe. */
  opciones?: number | null;
  /**
   * Las cifras que el bloque ya tiene, si llegaron: lo que cada tipo dibujaría se cuenta en ellas
   * (`bloques/capacidadDelBloque`, `cantidadesDe`), como lo cuenta el bloque al dibujarse. Sin ellas, la lista.
   */
  resultado?: Resultado | null;
  /** Preguntas de la misma escala que el estudio tiene para completar un tipo. */
  candidatas?: number;
  conVista: (tipo: TipoBloque) => boolean;
};

export const SIN_PREGUNTAS_PARA_COMPLETAR = "El estudio no tiene otras preguntas de esta escala.";

/** Una frase termina con su signo: las causas del modelo vienen sin punto. */
export function frase(texto: string): string {
  const limpio = texto.trim();
  return /[.?!]$/.test(limpio) ? limpio : `${limpio}.`;
}

/** Lo que le falta a un tipo incompleto, dicho corto para su tarjeta. */
export function textoDeLoQueFalta(faltan: number): string {
  return faltan === 1 ? "Falta 1 pregunta" : `Faltan ${faltan} preguntas`;
}

/**
 * Lo que el bloque dibujaría con el tipo: las opciones de su pregunta y cuántas preguntas lleva, y, si sus cifras ya
 * llegaron, lo que cuentan ellas para ese tipo (mandan sobre la lista: es lo que publica el motor).
 */
function cantidadesDe(e: EntradaDeGaleria, tipo: TipoBloque): Cantidades {
  const desdeLaLista: Cantidades = { ...(e.opciones !== null && e.opciones !== undefined ? { opciones: e.opciones } : {}), preguntas: e.perfil.preguntas };
  const desdeLasCifras = e.resultado ? cantidadesDelResultado({ ...e.bloque, tipo }, e.resultado) : {};
  return { ...desdeLaLista, ...desdeLasCifras };
}

/** El límite que ya pasa el bloque con su tipo: el de la tabla del tipo o, si es un gráfico de resumen, el suyo. */
function notaDeLaElegida(e: EntradaDeGaleria, tipo: TipoBloque): string | null {
  const resumen = resumenDe(e.bloque);
  if (!resumen) return causaPorCantidad(tipo, cantidadesDe(e, tipo));
  const v = veredictoDeResumen(resumen, null, cantidadesDe(e, tipo));
  return v.cabe ? null : v.causa;
}

function opcion(t: TipoCompatible, e: EntradaDeGaleria): OpcionDeTipo {
  const nombre = CATALOGO[t.tipo].nombre;
  const elegida = t.tipo === e.bloque.tipo;
  const base = { tipo: t.tipo, nombre, faltan: null, crece: null, recomendado: false, causa: null, nota: null };
  // El tipo que el bloque ya tiene no se retira: se dice el límite que pasa. Un gráfico de resumen, con los suyos.
  if (elegida) return { ...base, estado: "elegida", nota: notaDeLaElegida(e, t.tipo) };
  if (t.causa !== null && t.completar) {
    if ((e.candidatas ?? 0) < t.completar) return { ...base, estado: "apagada", causa: SIN_PREGUNTAS_PARA_COMPLETAR };
    return { ...base, estado: "incompleta", faltan: t.completar };
  }
  if (t.causa !== null) return { ...base, estado: "apagada", causa: frase(t.causa) };
  const porCantidad = causaPorCantidad(t.tipo, cantidadesDe(e, t.tipo));
  if (porCantidad) return { ...base, estado: "apagada", causa: porCantidad };
  const cabida = cabidaDelTipo(e.tablero ?? null, e.bloque, t.tipo);
  if (cabida.estado === "no-cabe") return { ...base, estado: "apagada", causa: cabida.causa };
  return { ...base, estado: "disponible", crece: cabida.estado === "crece" ? cabida.tamano : null, nota: notaDeEspacio(cabida) };
}

export function galeriaDeTipos(e: EntradaDeGaleria): Galeria {
  const compatibles = tiposParaPregunta(e.perfil).filter((t) => e.conVista(t.tipo));
  const todas = compatibles.map((t) => opcion(t, e));
  // Un bloque cuyo tipo no está entre los de su pregunta (lo eligió antes de cambiarla) lo conserva a la vista.
  if (!todas.some((o) => o.estado === "elegida") && e.conVista(e.bloque.tipo)) {
    todas.unshift({ tipo: e.bloque.tipo, nombre: CATALOGO[e.bloque.tipo].nombre, estado: "elegida", causa: null, nota: null, faltan: null, crece: null, recomendado: false });
  }
  const elegibles = todas.filter((o) => o.estado === "elegida" || o.estado === "disponible");
  const recomendada = elegibles[0]?.tipo ?? null;
  const conMarca = todas.map((o) => (o.tipo === recomendada ? { ...o, recomendado: true } : o));
  return {
    disponibles: [...conMarca.filter((o) => o.estado === "elegida" || o.estado === "disponible"), ...conMarca.filter((o) => o.estado === "incompleta")],
    noDisponibles: conMarca.filter((o) => o.estado === "apagada"),
  };
}

/**
 * Los tipos que el inspector deja a la vista: los primeros que se pueden elegir y, siempre, el que el bloque tiene.
 * Los demás están en el panel de todos los tipos.
 */
export function sugeridos(galeria: Galeria, cuantos = 4): OpcionDeTipo[] {
  const elegibles = galeria.disponibles.filter((o) => o.estado !== "incompleta");
  const primeros = elegibles.slice(0, cuantos);
  const elegida = elegibles.find((o) => o.estado === "elegida");
  if (elegida && !primeros.includes(elegida)) primeros[primeros.length - 1] = elegida;
  return primeros;
}

/** Cuántos tipos quedan fuera de los sugeridos: lo que abre "Todos los tipos". */
export function totalDeTipos(galeria: Galeria): number {
  return galeria.disponibles.length + galeria.noDisponibles.length;
}

/** Lo que oye quien usa lector de pantalla al llegar a una tarjeta, después del nombre. */
export function descripcionDeOpcion(o: OpcionDeTipo): string {
  return [o.recomendado ? "Recomendado." : null, o.estado === "incompleta" && o.faltan ? `${textoDeLoQueFalta(o.faltan)}.` : null, o.causa, o.nota].filter(Boolean).join(" ");
}

/** Un gráfico de resumen como tarjeta de la galería: el que pide algo abre su paso, como un tipo por completar. */
export function opcionDeResumen(r: OpcionDeResumen): OpcionDeTipo {
  return {
    tipo: r.tipo,
    nombre: r.nombre,
    resumen: r.clave,
    estado: r.estado === "disponible" ? "incompleta" : r.estado,
    causa: r.causa,
    nota: r.estado === "disponible" && r.pide ? TEXTO_DE_LO_QUE_PIDE[r.pide] : null,
    faltan: null,
    crece: null,
    recomendado: false,
  };
}
