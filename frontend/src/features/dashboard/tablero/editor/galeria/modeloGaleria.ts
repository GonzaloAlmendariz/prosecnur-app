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
import { convenienciaDeTipo } from "../../modelo/convenienciaDeTipo";
import type { Bloque, Resultado, Tablero, TipoBloque } from "../../modelo/tipos";
import { TEXTO_DE_LO_QUE_PIDE, type ClaveDeResumen, type OpcionDeResumen } from "./resumenes";
import { cabidaDelTipo, causaPorCantidad, notaDeEspacio, type Cantidades, type Tamano } from "./limitesDelTipo";
import { aplicaVariante, causaDeVariante, NOMBRE_DE_VARIANTE, varianteDelBloque, variantesDelTipo, type Variante } from "../../modelo/varianteDeBloque";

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
  /** En la recomendada: por qué conviene a esta pregunta (`modelo/convenienciaDeTipo.ts`). Una frase con su punto. */
  porQue?: string | null;
  /** Un gráfico de resumen (`resumenes.ts`): `tipo` es el que dibuja su tarjeta. */
  resumen?: ClaveDeResumen;
  /** Otra forma del mismo tipo (`modelo/varianteDeBloque.ts`): se guarda con `tipo` y `aspecto.variante`. */
  variante?: Variante;
};

/** Lo que distingue una tarjeta de otra: el tipo y, si la tiene, su variante. */
export function claveDeOpcion(o: Pick<OpcionDeTipo, "tipo" | "variante" | "resumen">): string {
  return o.resumen ?? (o.variante ? `${o.tipo}-${o.variante}` : o.tipo);
}

/**
 * Las variantes de cada tipo que se puede elegir, justo después de él (`modelo/varianteDeBloque.ts`). Una variante hereda
 * lo que el tipo no deja (su tope, su tamaño) y suma el suyo; la elegida es la que el bloque guarda, y entonces el tipo
 * sin variante deja de serlo.
 */
function conVariantes(opciones: readonly OpcionDeTipo[], e: EntradaDeGaleria): OpcionDeTipo[] {
  const guardada = varianteDelBloque(e.bloque);
  const salida: OpcionDeTipo[] = [];
  for (const o of opciones) {
    const propia = o.tipo === e.bloque.tipo;
    salida.push(propia && o.estado === "elegida" && guardada ? { ...o, estado: "disponible", nota: null } : o);
    if (o.estado !== "elegida" && o.estado !== "disponible") continue;
    for (const v of variantesDelTipo(o.tipo).filter((x) => aplicaVariante(x, e.perfil.tipo))) {
      const causa = causaDeVariante(v, e.perfil.tipo, cantidadesDe(e, o.tipo));
      const elegida = propia && guardada === v;
      salida.push({
        ...o,
        variante: v,
        nombre: NOMBRE_DE_VARIANTE[v],
        recomendado: false,
        porQue: null,
        estado: elegida ? "elegida" : causa ? "apagada" : "disponible",
        causa: elegida ? null : causa,
        nota: elegida ? null : o.nota,
      });
    }
  }
  return salida;
}

export type Galeria = {
  /** Las que se pueden elegir, en su orden; las que hay que completar van al final. */
  disponibles: OpcionDeTipo[];
  noDisponibles: OpcionDeTipo[];
  /**
   * El tipo que conviene a la pregunta cuando el bloque tiene otro, y la frase que dice por qué. `null` si el bloque
   * ya lo tiene, si no hay nada que decir o si el tipo no se puede elegir.
   */
  conviene: { tipo: TipoBloque; nombre: string; razon: string } | null;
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
  // Partir por grupos no es un tipo (decisión R5 del 19-12): se elige en "Comparar por" del panel. El Cruce solo se
  // lista si el bloque ya lo es; sus variantes (las brechas) siguen a la vista.
  const todas = conVariantes(compatibles.map((t) => opcion(t, e)), e).filter((o) => o.tipo !== "cruce" || o.variante || o.estado === "elegida");
  // Un bloque cuyo tipo no está entre los de su pregunta (lo eligió antes de cambiarla) lo conserva a la vista.
  if (!todas.some((o) => o.estado === "elegida") && e.conVista(e.bloque.tipo)) {
    todas.unshift({ tipo: e.bloque.tipo, nombre: CATALOGO[e.bloque.tipo].nombre, estado: "elegida", causa: null, nota: null, faltan: null, crece: null, recomendado: false });
  }
  const elegibles = todas.filter((o) => (o.estado === "elegida" || o.estado === "disponible") && !o.variante);
  // Lo que conviene por el número de opciones manda sobre el orden de siempre, si se puede elegir.
  const conveniencia = convenienciaDeTipo(e.perfil, e.opciones);
  const queConviene = conveniencia?.tipos.map((t) => elegibles.find((o) => o.tipo === t)).find((o) => o !== undefined) ?? null;
  const recomendada = queConviene?.tipo ?? elegibles[0]?.tipo ?? null;
  const porQue = queConviene && conveniencia ? conveniencia.razon : null;
  const conMarca = todas.map((o) => (o.tipo === recomendada && !o.variante ? { ...o, recomendado: true, porQue } : o));
  const yaLoTiene = !!conveniencia && conveniencia.tipos.includes(e.bloque.tipo);
  return {
    conviene: queConviene && porQue && !yaLoTiene ? { tipo: queConviene.tipo, nombre: queConviene.nombre, razon: porQue } : null,
    disponibles: [...conMarca.filter((o) => o.estado === "elegida" || o.estado === "disponible"), ...conMarca.filter((o) => o.estado === "incompleta")],
    noDisponibles: conMarca.filter((o) => o.estado === "apagada"),
  };
}

/**
 * Los tipos que el inspector deja a la vista: los primeros que se pueden elegir y, siempre, el que el bloque tiene.
 * Los demás están en el panel de todos los tipos.
 */
export function sugeridos(galeria: Galeria, cuantos = 4): OpcionDeTipo[] {
  // Las variantes viven en el panel de todos los tipos; a la vista solo la que el bloque tiene.
  const elegibles = galeria.disponibles.filter((o) => o.estado !== "incompleta" && (!o.variante || o.estado === "elegida"));
  const primeros = elegibles.slice(0, cuantos);
  // Siempre a la vista: el tipo del bloque y, si no es el mismo, el que conviene a la pregunta. Entran por el final.
  // Sin repetir: cuando la recomendada es la que el bloque ya tiene (el mapa de la pregunta territorial), va una vez.
  const fijos = [elegibles.find((o) => o.recomendado && o.porQue), elegibles.find((o) => o.estado === "elegida")].filter(
    (o, i, lista): o is OpcionDeTipo => !!o && !primeros.includes(o) && lista.indexOf(o) === i,
  );
  let hueco = primeros.length - 1;
  for (const o of fijos) {
    while (hueco >= 0 && (primeros[hueco].estado === "elegida" || (primeros[hueco].recomendado && primeros[hueco].porQue))) hueco -= 1;
    if (hueco < 0) break;
    primeros[hueco] = o;
    hueco -= 1;
  }
  return primeros;
}

/** Cuántos tipos quedan fuera de los sugeridos: lo que abre "Todos los tipos". */
export function totalDeTipos(galeria: Galeria): number {
  return galeria.disponibles.length + galeria.noDisponibles.length;
}

/** Lo que oye quien usa lector de pantalla al llegar a una tarjeta, después del nombre. */
export function descripcionDeOpcion(o: OpcionDeTipo): string {
  return [o.recomendado ? "Recomendado." : null, o.recomendado ? (o.porQue ?? null) : null, o.estado === "incompleta" && o.faltan ? `${textoDeLoQueFalta(o.faltan)}.` : null, o.causa, o.nota].filter(Boolean).join(" ");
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
